import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameSpec } from '@sparkplay/spec';
import { openDb, type Db } from '@/db/client';
import { builds, conversations, games, kids, parents, safetyEvents } from '@/db/schema';
import {
  costByKind,
  daysAgo,
  familyCosts,
  kpis,
  getBuild,
  isAdmin,
  markReviewed,
  overview,
  qaFailures,
  recentBuilds,
  safetyQueue,
} from './admin';

const spec = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../../packages/spec/examples/dragon-star-dash.json'),
    'utf8',
  ),
) as GameSpec;

let db: Db;
let gameId: string;
let kidId: string;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
  const [parent] = await db
    .insert(parents)
    .values({ email: 'admin-test@example.test', displayName: 'P' })
    .returning();
  const [kid] = await db
    .insert(kids)
    .values({ parentId: parent!.id, name: 'Ari', age: 9 })
    .returning();
  kidId = kid!.id;
  const [game] = await db
    .insert(games)
    .values({ kidId, title: 'Star Quest', status: 'launched' })
    .returning();
  gameId = game!.id;
  await db.insert(builds).values([
    { gameId, kind: 'sneak-peek', spec, status: 'passed', costUsd: 0.4, attempts: 1 },
    {
      gameId,
      kind: 'sneak-peek',
      spec,
      status: 'failed',
      costUsd: 0.6,
      attempts: 3,
      error: 'QA failed',
    },
    {
      gameId,
      kind: 'launch',
      spec,
      status: 'passed',
      costUsd: 1.5,
      attempts: 2,
      qaReport: {
        pass: true,
        failures: [{ layer: 'smoke', severity: 'minor', message: 'Low frame rate: 20 fps.' }],
      },
    },
  ]);
  await db.insert(safetyEvents).values([
    {
      kidId,
      gameId,
      kind: 'personal-info',
      detail: "Removed from the kid's message: email",
      turn: 1,
    },
    { kidId, gameId, kind: 'redirect', detail: 'Violent words', turn: 2 },
  ]);
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

describe('admin access', () => {
  it('uses the email list, and in dev with no list lets any signed-in parent in', () => {
    expect(isAdmin('a@x.test', { SPARKPLAY_ADMIN_EMAILS: 'a@x.test, b@x.test' })).toBe(true);
    expect(isAdmin('A@X.test', { SPARKPLAY_ADMIN_EMAILS: 'a@x.test' })).toBe(true);
    expect(isAdmin('c@x.test', { SPARKPLAY_ADMIN_EMAILS: 'a@x.test' })).toBe(false);
    expect(isAdmin('c@x.test', { NODE_ENV: 'development' })).toBe(true);
    expect(isAdmin('c@x.test', { NODE_ENV: 'production' })).toBe(false);
    expect(isAdmin('c@x.test', { NODE_ENV: 'production', SPARKPLAY_KID_TEST: '1' })).toBe(true);
    expect(isAdmin(undefined, { NODE_ENV: 'development' })).toBe(false);
  });
});

describe('admin data', () => {
  it('adds up AI cost per kind of build, with the cost per passed build', async () => {
    const costs = await costByKind(db);
    const peek = costs.find((c) => c.kind === 'sneak-peek')!;
    expect(peek).toMatchObject({ builds: 2, passed: 1, failed: 1 });
    expect(peek.totalUsd).toBeCloseTo(1.0);
    expect(peek.perPassedUsd).toBeCloseTo(1.0);
    const launch = costs.find((c) => c.kind === 'launch')!;
    expect(launch.perPassedUsd).toBeCloseTo(1.5);
    expect(costs.find((c) => c.kind === 'edit')).toMatchObject({ builds: 0, perPassedUsd: 0 });
  });

  it('lists builds, filtered by status, with the game title', async () => {
    const failed = await recentBuilds(db, { status: 'failed' });
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ gameTitle: 'Star Quest', build: { error: 'QA failed' } });
    expect((await recentBuilds(db)).length).toBe(3);
    expect(await getBuild(db, 'nope')).toBeUndefined();
    expect((await getBuild(db, failed[0]!.build.id))?.build.attempts).toBe(3);
  });

  it('reads QA failures from a report, tolerating odd shapes', async () => {
    const [launch] = (await recentBuilds(db)).filter((r) => r.build.kind === 'launch');
    expect(qaFailures(launch!.build.qaReport)).toEqual([
      { layer: 'smoke', severity: 'minor', message: 'Low frame rate: 20 fps.' },
    ]);
    expect(qaFailures(null)).toEqual([]);
    expect(qaFailures({ failures: [{ foo: 1 }] })).toEqual([
      { severity: 'unknown', message: '{"foo":1}' },
    ]);
  });

  it('queues safety events for review, showing age but not name', async () => {
    const queue = await safetyQueue(db);
    expect(queue.map((r) => r.event.kind).sort()).toEqual(['personal-info', 'redirect']);
    expect(queue[0]).toMatchObject({ kidAge: 9, gameTitle: 'Star Quest' });
    expect(JSON.stringify(queue)).not.toContain('Ari');
    expect(await markReviewed(db, queue[0]!.event.id)).toBe(true);
    expect(await markReviewed(db, queue[0]!.event.id)).toBe(false);
    expect(await safetyQueue(db)).toHaveLength(1);
    expect(await safetyQueue(db, { reviewed: true })).toHaveLength(1);
  });

  it('summarizes the platform', async () => {
    expect(await overview(db)).toMatchObject({
      games: 1,
      launched: 1,
      activeBuilds: 0,
      failedBuilds: 1,
    });
  });

  it('KPI tiles: families, launches, first-try rate and cost per launched game', async () => {
    const all = await kpis(db);
    expect(all.gamesLaunched).toBe(1);
    expect(all.sneakPeeksBuilt).toBe(1);
    // 3 finished builds: the passed sneak peek (1 attempt) is the only first-try pass.
    expect(all.firstTryRate).toBeCloseTo(1 / 3);
    // The launched game's builds cost 0.4 + 0.6 + 1.5.
    expect(all.costPerLaunch).toBeCloseTo(2.5);
    expect(all.activeFamilies).toBe(0);
    const future = await kpis(db, new Date(Date.now() + 86_400_000));
    expect(future).toMatchObject({ gamesLaunched: 0, firstTryRate: null, costPerLaunch: null });
    expect(daysAgo(7, new Date('2026-11-08T00:00:00Z')).toISOString()).toBe(
      '2026-11-01T00:00:00.000Z',
    );
  });

  it('adds up AI cost per family per month, against the $8 alert', async () => {
    const month = new Date().toISOString().slice(0, 7);
    const [big] = await db
      .insert(parents)
      .values({ email: 'big-family@example.test', displayName: 'B' })
      .returning();
    const [kid] = await db
      .insert(kids)
      .values({ parentId: big!.id, name: 'Bo', age: 8 })
      .returning();
    const [game] = await db
      .insert(games)
      .values({ kidId: kid!.id, title: 'Big Game', status: 'launched' })
      .returning();
    await db.insert(builds).values([
      { gameId: game!.id, kind: 'launch', spec, status: 'passed', costUsd: 8.5, attempts: 1 },
      {
        gameId: game!.id,
        kind: 'sneak-peek',
        spec,
        status: 'passed',
        costUsd: 1,
        attempts: 1,
        createdAt: new Date('2020-01-15T00:00:00Z'),
      },
    ]);
    await db
      .insert(conversations)
      .values({ gameId: game!.id, phase: 'design', state: {}, costUsd: 0.25 });
    // The first family (0.4 + 0.6 + 1.5 in builds) is near the alert at 75% of $3.
    const result = await familyCosts(db, month, { alertUsd: 3 });
    expect(result.families).toBe(2);
    expect(result.top[0]).toMatchObject({
      email: 'big-family@example.test',
      buildsUsd: 8.5,
      chatsUsd: 0.25,
    });
    expect(result.top[0]!.totalUsd).toBeCloseTo(8.75);
    expect(result.top[1]!.totalUsd).toBeCloseTo(2.5);
    expect(result.averageUsd).toBeCloseTo((8.75 + 2.5) / 2);
    expect(result).toMatchObject({ overAlert: 1, nearAlert: 1 });
    expect(await familyCosts(db, '2020-01')).toMatchObject({ families: 1, overAlert: 0 });
    expect(await familyCosts(db, '2019-06')).toMatchObject({ families: 0, averageUsd: null });
  });
});
