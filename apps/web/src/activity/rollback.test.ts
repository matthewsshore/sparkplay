import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { desc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameSpec } from '@sparkplay/spec';
import { openDb, type Db } from '@/db/client';
import { activityEvents, games, kids, parents, versions } from '@/db/schema';
import {
  checkRollback,
  failingToLoad,
  recentRollbacks,
  ROLLBACK_KIND,
  versionHealth,
} from './rollback';

const spec = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../../packages/spec/examples/dragon-star-dash.json'),
    'utf8',
  ),
) as GameSpec;

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await (db.$client as { close(): Promise<void> }).close();
});

let n = 0;
/** A launched game with versions 1 (launch) .. `count` (edits), each its own bundle. */
async function launchedGame(count: number) {
  const [parent] = await db
    .insert(parents)
    .values({ email: `rb${n++}@example.test`, displayName: 'P' })
    .returning();
  const [kid] = await db
    .insert(kids)
    .values({ parentId: parent!.id, name: 'Ari', age: 8 })
    .returning();
  const [game] = await db
    .insert(games)
    .values({ kidId: kid!.id, title: 'Fox Run', status: 'launched' })
    .returning();
  const bundles: string[] = [];
  for (let i = 1; i <= count; i++) {
    const bundle = randomUUID();
    bundles.push(bundle);
    await db.insert(versions).values({
      gameId: game!.id,
      number: i,
      kind: i === 1 ? 'launch' : 'edit',
      spec,
      bundleKey: `${game!.id}/${bundle}`,
    });
  }
  return { game: game!, kid: kid!, bundles };
}

/** Plants play signals for one bundle, as the kid's browser would send them. */
async function plant(
  gameId: string,
  kidId: string,
  version: string,
  signals: Record<string, unknown>[],
  context = 'game',
) {
  for (const s of signals)
    await db
      .insert(activityEvents)
      .values({ kidId, gameId, kind: 'play-signal', data: { ...s, version, context } });
}
const failed = { signal: 'load-failed', error: 'start:TypeError' };
const drew = { signal: 'first-frame', ms: 900 };

async function current(gameId: string) {
  const [v] = await db
    .select()
    .from(versions)
    .where(eq(versions.gameId, gameId))
    .orderBy(desc(versions.number))
    .limit(1);
  return v!;
}

describe('rolling back bad versions', () => {
  it('a version counts as failing at 3 or more failures and half the opens', () => {
    expect(failingToLoad({ opened: 2, loadFailed: 2 })).toBe(false);
    expect(failingToLoad({ opened: 3, loadFailed: 3 })).toBe(true);
    expect(failingToLoad({ opened: 6, loadFailed: 3 })).toBe(true);
    expect(failingToLoad({ opened: 7, loadFailed: 3 })).toBe(false);
    expect(failingToLoad(undefined)).toBe(false);
  });

  it('goes back to the previous version when the new one keeps failing to load, and logs it', async () => {
    const { game, kid, bundles } = await launchedGame(2);
    await plant(game.id, kid.id, bundles[0]!, [drew, drew]);
    await plant(game.id, kid.id, bundles[1]!, [failed, failed]);
    expect(await checkRollback(db, game.id)).toBeNull(); // two failures: not yet
    await plant(game.id, kid.id, bundles[1]!, [drew, failed]);

    const log = await checkRollback(db, game.id);
    expect(log).toMatchObject({
      from: 2,
      to: 1,
      restoredAs: 3,
      version: bundles[1],
      opened: 4,
      loadFailed: 3,
      errors: { 'start:TypeError': 3 },
    });
    const now = await current(game.id);
    expect(now).toMatchObject({ number: 3, kind: 'restore', restoredFrom: 1 });
    expect(now.bundleKey).toBe(`${game.id}/${bundles[0]}`);

    const [logged] = await recentRollbacks(db);
    expect(logged).toMatchObject({
      gameId: game.id,
      gameTitle: 'Fox Run',
      log: { from: 2, to: 1 },
    });
    // Checking again does nothing: the restored version has no failures of its own yet.
    expect(await checkRollback(db, game.id)).toBeNull();
    expect((await current(game.id)).number).toBe(3);
  });

  it('skips earlier versions that failed too, and does nothing when none loads', async () => {
    const { game, kid, bundles } = await launchedGame(3);
    await plant(game.id, kid.id, bundles[1]!, [failed, failed, failed]);
    await plant(game.id, kid.id, bundles[2]!, [failed, failed, failed]);
    expect(await checkRollback(db, game.id)).toMatchObject({ from: 3, to: 1 });

    const other = await launchedGame(2);
    await plant(other.game.id, other.kid.id, other.bundles[0]!, [failed, failed, failed]);
    await plant(other.game.id, other.kid.id, other.bundles[1]!, [failed, failed, failed]);
    expect(await checkRollback(db, other.game.id)).toBeNull();
    expect((await current(other.game.id)).number).toBe(2);
  });

  it('ignores sneak peeks, healthy versions and games with one version', async () => {
    const { game, kid, bundles } = await launchedGame(2);
    await plant(game.id, kid.id, bundles[1]!, [failed, failed, failed], 'sneak-peek');
    await plant(game.id, kid.id, bundles[1]!, [drew, drew, drew, drew, failed]);
    expect(await checkRollback(db, game.id)).toBeNull();

    const single = await launchedGame(1);
    await plant(single.game.id, single.kid.id, single.bundles[0]!, [failed, failed, failed]);
    expect(await checkRollback(db, single.game.id)).toBeNull();
  });

  it('lists versions with bad signals for the admin view, failing ones first', async () => {
    const { game, kid, bundles } = await launchedGame(2);
    await plant(game.id, kid.id, bundles[0]!, [drew, drew, { signal: 'early-quit', seconds: 3 }]);
    await plant(game.id, kid.id, bundles[1]!, [failed, failed, failed]);
    const mine = (await versionHealth(db, new Date(0))).filter((v) => v.gameId === game.id);
    expect(mine.map((v) => [v.numbers, v.current, v.failing])).toEqual([
      [[2], true, true],
      [[1], false, false],
    ]);
  });

  it('the rollback event is written by the server only', async () => {
    const { ACTIVITY_KINDS } = await import('./activity');
    expect((ACTIVITY_KINDS as readonly string[]).includes(ROLLBACK_KIND)).toBe(false);
  });
});
