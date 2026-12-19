import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameSpec } from '@sparkplay/spec';
import { reportSince } from '@/admin/report-since';
import { testReport } from '@/admin/test-report';
import { openDb, type Db } from '@/db/client';
import { activityEvents, builds, conversations, games, kids, parents } from '@/db/schema';
import { parseActivity, recordActivity, MAX_EVENT_BYTES } from './activity';
import { toPacific } from '@/admin/time';

const spec = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../../packages/spec/examples/dragon-star-dash.json'),
    'utf8',
  ),
) as GameSpec;

let db: Db;
beforeAll(async () => {
  db = await openDb();
});
afterAll(async () => {
  await (db.$client as { close(): Promise<void> }).close();
});

async function family(name: string, age = 8) {
  const [parent] = await db
    .insert(parents)
    .values({ email: `${name}@example.test`, displayName: 'P' })
    .returning();
  const [kid] = await db.insert(kids).values({ parentId: parent!.id, name, age }).returning();
  const [game] = await db
    .insert(games)
    .values({ kidId: kid!.id, title: `${name}'s Fox Run`, status: 'launched' })
    .returning();
  return { kid: kid!, game: game! };
}

describe('activity events', () => {
  it('keeps only known kinds, game ids and small plain data', () => {
    expect(parseActivity({ kind: 'play-end', data: { score: 3, result: 'won' } })).toEqual({
      kind: 'play-end',
      data: { score: 3, result: 'won' },
    });
    expect(parseActivity({ kind: 'hack', data: {} })).toBeNull();
    expect(parseActivity({ kind: 'voice', gameId: 'not-a-uuid', data: {} })).toBeNull();
    expect(parseActivity({ kind: 'app-error', data: 'oops' })).toBeNull();
    const big = Object.fromEntries(
      Array.from({ length: 20 }, (_, i) => [`k${i}`, 'x'.repeat(400)]),
    );
    expect(JSON.stringify(big).length).toBeGreaterThan(MAX_EVENT_BYTES);
    expect(parseActivity({ kind: 'app-error', data: big })).toBeNull();
  });

  it('cleans personal information out of what voice heard', () => {
    const event = parseActivity({
      kind: 'voice',
      data: { result: 'heard', heard: 'a cat game, my email is ari@example.com' },
    });
    expect(event?.data.heard).not.toContain('ari@example.com');
  });

  it("only records events for the kid's own games", async () => {
    const mine = await family('Ari');
    const theirs = await family('Bo');
    const event = { kind: 'play-start' as const, gameId: theirs.game.id, data: {} };
    expect(await recordActivity(db, mine.kid, event)).toBe(false);
    expect(await recordActivity(db, mine.kid, { ...event, gameId: mine.game.id })).toBe(true);
    expect(await recordActivity(db, null, { kind: 'app-error', data: { message: 'x' } })).toBe(
      true,
    );
  });
});

describe('kid-test report', () => {
  it('tells each kid’s story with names removed', async () => {
    // Only this test's kid: start the report after the earlier tests' data.
    await new Promise((r) => setTimeout(r, 20));
    const since = new Date();
    const { kid, game } = await family('Maya', 9);
    await db.insert(conversations).values({
      gameId: game.id,
      phase: 'design',
      costUsd: 0.1,
      state: {
        messages: [
          { from: 'pixel', text: 'What do you want to make?' },
          { from: 'kid', text: 'a fox that jumps, I am Maya' },
        ],
      },
    });
    const asked = new Date();
    await db.insert(builds).values([
      {
        gameId: game.id,
        kind: 'sneak-peek',
        spec,
        status: 'passed',
        attempts: 1,
        costUsd: 0.3,
        createdAt: asked,
        finishedAt: new Date(asked.getTime() + 150_000),
      },
      {
        gameId: game.id,
        kind: 'launch',
        spec,
        status: 'failed',
        attempts: 3,
        costUsd: 0.9,
        error: 'QA failed after 3 attempts.',
        qaReport: {
          failures: [{ severity: 'major', message: 'The fox can never reach the flag.' }],
        },
        createdAt: asked,
        finishedAt: new Date(asked.getTime() + 400_000),
      },
      // Launched again, rescued as a simpler version; the full idea is tried in the background.
      {
        gameId: game.id,
        kind: 'launch',
        spec,
        status: 'passed',
        attempts: 5,
        costUsd: 1.4,
        rescue: {
          how: 'simpler',
          note: "Maya's fox jumps lower now",
          failedWith: ['The fox can never reach the flag.'],
        },
        looks: {
          looks: 7,
          looksBefore: 5,
          pictureMatch: 6,
          pictureMatchWhy: 'Same | candy hills, no waterfall',
        },
        createdAt: new Date(asked.getTime() + 500_000),
        finishedAt: new Date(asked.getTime() + 900_000),
      },
      {
        gameId: game.id,
        kind: 'edit',
        spec,
        status: 'passed',
        background: true,
        request: 'The full idea',
        attempts: 2,
        costUsd: 0.6,
        createdAt: new Date(asked.getTime() + 900_000),
        finishedAt: new Date(asked.getTime() + 1_200_000),
      },
    ]);
    await db.insert(activityEvents).values([
      { kidId: kid.id, gameId: game.id, kind: 'play-start', data: { context: 'sneak-peek' } },
      {
        kidId: kid.id,
        gameId: game.id,
        kind: 'play-end',
        data: {
          context: 'sneak-peek',
          result: 'lost',
          reason: 'out-of-lives',
          level: 1,
          levels: 1,
          score: 4,
          seconds: 31,
        },
      },
      {
        kidId: kid.id,
        gameId: game.id,
        kind: 'voice',
        data: { result: 'heard', heard: 'a fox', seconds: 2, waitMs: 3100 },
      },
      {
        kidId: kid.id,
        gameId: game.id,
        kind: 'game-error',
        data: { message: 'boom', sceneId: 'level-1', step: 9, seed: 42, context: 'game' },
      },
      {
        kidId: kid.id,
        gameId: game.id,
        kind: 'play-frames',
        data: {
          fps: 22.5,
          slowest: 9,
          seconds: 40,
          screen: '1180x820',
          ratio: 2,
          gpu: 'Apple GPU',
          context: 'game',
        },
      },
      ...[
        { signal: 'first-frame', ms: 1800 },
        { signal: 'first-input', ms: 2500 },
        { signal: 'stalled', seconds: 60, level: 1, pressing: true },
        { signal: 'early-quit', seconds: 12 },
      ].map((data) => ({
        kidId: kid.id,
        gameId: game.id,
        kind: 'play-signal',
        data: { ...data, context: 'game', version: 'build-v2' },
      })),
      {
        kidId: kid.id,
        gameId: game.id,
        kind: 'play-signal',
        data: {
          signal: 'load-failed',
          error: 'window:TypeError',
          context: 'game',
          version: 'build-v1',
        },
      },
    ]);
    const report = await testReport(db, since);
    expect(report).not.toMatch(/Maya/);
    expect(report).toContain('## Kid 1 (age 9)');
    expect(report).toContain('"Kid 1\'s Fox Run" (launched)');
    expect(report).toContain('- Kid: a fox that jumps, I am Kid 1');
    expect(report).toMatch(/\| sneak-peek \| 2:30 \| passed \| 1 \| \$0\.30 \|/);
    expect(report).toContain('The fox can never reach the flag.');
    expect(report).toContain('peek lost (out-of-lives) at level 1/1, score 4, 31s');
    expect(report).toContain('heard "a fox" (2s of talking, 3.1s to write)');
    expect(report).toContain('boom (game, scene level-1, step 9, seed 42)');
    expect(report).toMatch(/Sneak peeks: 1 of 1 built; launches: 1 of 2/);
    // The looks and picture-match scores from the build log: per build and in the summary.
    expect(report).toContain(
      '| launch | 6:40 | passed | 5 | $1.40 | 5 → 7 | 6: Same / candy hills, no waterfall |',
    );
    expect(report).toContain('| sneak-peek | 2:30 | passed | 1 | $0.30 | - | - |');
    expect(report).toContain(
      '- Looks of launches (0-10): median 7, 1 of 1 at 7 or more; picture match: median 6 over 1 in a world with a picture',
    );
    // The rescue: which step saved the launch, and what the background build did.
    expect(report).toContain(
      '- Rescue: 1 of 2 launches needed it (1 simpler, 0 template), 1 failed anyway; background builds finished the full game 1 of 1 times for $0.60',
    );
    expect(report).toContain('## Rescue');
    expect(report).toContain(
      '| "Kid 1\'s Fox Run" | simpler | Kid 1\'s fox jumps lower now | full game, 2 attempts, $0.60 |',
    );
    // How smoothly it ran on the kid's tablet: under 30 frames a second is choppy.
    expect(report).toContain(
      '**Frame rate:** 22.5 frames a second on average, slowest second 9 (over 40s; screen 1180x820 at 2x, Apple GPU) - choppy.',
    );
    expect(report).toContain("Frame rate on the kids' devices: median 23 frames a second, 1 of 1");
    // Play signals, per game version, worst first: v1 never loaded, v2 loaded and was quit.
    expect(report).toContain(
      '- Play signals: 2 games opened, 1 failed to load, 0 left while loading, 1 of 1 quit within 20 s, 1 runs stalled',
    );
    expect(report).toContain('## Play signals');
    expect(report).toContain('| "Kid 1\'s Fox Run" | build-v1 | 1 | 1 (window:TypeError x1) | 0 |');
    expect(report).toContain(
      '| "Kid 1\'s Fox Run" | build-v2 | 1 | 0 | 0 | 1.8 s | 2.5 s | - | 1 (100%) | 1 (1) |',
    );
  });

  it('starts today (Pacific time) unless told otherwise', () => {
    const now = new Date('2026-11-14T23:30:00Z'); // 3:30 PM Pacific
    expect(toPacific(reportSince(null, now))).toBe('2026-11-14T00:00');
    expect(toPacific(reportSince('2026-11-14T09:00', now))).toBe('2026-11-14T09:00');
    expect(toPacific(reportSince('nonsense', now))).toBe('2026-11-14T00:00');
  });
});
