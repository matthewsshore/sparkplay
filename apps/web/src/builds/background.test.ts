import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameSpec } from '@sparkplay/spec';
import { repeatedFailures } from '@/admin/admin';
import { openDb, type Db } from '@/db/client';
import { builds, games } from '@/db/schema';
import { addKid, findOrCreateParent, recordConsent } from '@/family/family';
import { createGame } from '@/kid/games';
import { backgroundCaps, fullIdeaRequest, startBackground } from './background';
import type { BuildRescue } from './builder';
import { requestBuild, type BuildRunner } from './runner';

let db: Db;
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

/** A runner that only collects what was queued (nothing is built in these tests). */
const queued: string[] = [];
const runner = { enqueue: (id: string) => queued.push(id) } as unknown as BuildRunner;
const spec = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../../packages/spec/examples/dragon-star-dash.json'),
    'utf8',
  ),
) as GameSpec;
const rescue: BuildRescue = {
  how: 'simpler',
  note: 'you collect the carrots instead of pecking them.',
  failedWith: ["Even with cheats the game couldn't be won."],
};

let n = 0;
async function launchedGame(parentEmail = `bg${n++}@example.test`) {
  const parent = await findOrCreateParent(db, { email: parentEmail, displayName: 'P' });
  await recordConsent(db, parent.id);
  const kid = (await addKid(db, parent.id, { name: 'Ari', age: 8 })).kid!;
  const game = await createGame(db, kid);
  await db.update(games).set({ status: 'launched', launchSpec: spec }).where(eq(games.id, game.id));
  return { game, parentEmail };
}

describe('the background build of a rescued game', () => {
  it('asks for the full idea once per game, as an edit of the working game', async () => {
    const { game } = await launchedGame();
    const started = await startBackground(db, runner, game.id, rescue);
    expect(started.started).toBe(true);
    const [build] = await db.select().from(builds).where(eq(builds.gameId, game.id));
    expect(build).toMatchObject({ kind: 'edit', background: true, status: 'queued' });
    expect(build?.request).toBe(fullIdeaRequest(rescue));
    expect(build?.request).toContain('pecking');
    // Once is all a game gets.
    await db.update(builds).set({ status: 'failed' }).where(eq(builds.gameId, game.id));
    expect(await startBackground(db, runner, game.id, rescue)).toMatchObject({ started: false });
  });

  it("stays within the day's budget and the family's month", async () => {
    const caps = { dailyUsd: 5, familyMonthlyUsd: 2 };
    // This family already spent $2 on background builds this month.
    const first = await launchedGame('family@example.test');
    await db.insert(builds).values({
      gameId: first.game.id,
      kind: 'edit',
      status: 'failed',
      spec,
      background: true,
      costUsd: 2,
    });
    const second = await launchedGame('family@example.test');
    expect(await startBackground(db, runner, second.game.id, rescue, caps)).toEqual({
      started: false,
      reason: "This family's background budget for the month is used up.",
    });
    // Another family, but today's budget for everyone is gone.
    const other = await launchedGame();
    expect(
      await startBackground(db, runner, other.game.id, rescue, { ...caps, dailyUsd: 2 }),
    ).toMatchObject({ started: false, reason: "Today's background budget is used up." });
  });

  it("the kid's own change wins over a background build still waiting", async () => {
    const { game } = await launchedGame();
    await startBackground(db, runner, game.id, rescue);
    const mine = await requestBuild(db, runner, {
      gameId: game.id,
      kind: 'edit',
      spec,
      request: 'spooky music',
    });
    expect(mine.build).toBeDefined();
    const all = await db.select().from(builds).where(eq(builds.gameId, game.id));
    expect(all.find((b) => b.background)?.status).toBe('failed');
  });

  it('reads its caps from the settings', () => {
    expect(backgroundCaps({})).toEqual({ dailyUsd: 25, familyMonthlyUsd: 10 });
    expect(
      backgroundCaps({
        SPARKPLAY_BACKGROUND_DAILY_USD: '40',
        SPARKPLAY_BACKGROUND_FAMILY_MONTHLY_USD: '5',
      }),
    ).toEqual({ dailyUsd: 40, familyMonthlyUsd: 5 });
  });
});

describe('the same QA failure in several games', () => {
  it('is flagged for us, numbers left out so close variants group together', async () => {
    const a = await launchedGame();
    const b = await launchedGame();
    await db.insert(builds).values([
      {
        gameId: a.game.id,
        kind: 'launch',
        status: 'passed',
        spec,
        rescue: { ...rescue, failedWith: ['still not won after 120 s.'] },
      },
      {
        gameId: b.game.id,
        kind: 'launch',
        status: 'failed',
        spec,
        qaReport: { failures: [{ severity: 'blocker', message: 'still not won after 121 s.' }] },
      },
    ]);
    const flagged = await repeatedFailures(db);
    expect(flagged).toContainEqual({ failure: 'still not won after # s.', games: 2, rescued: 1 });
  });
});
