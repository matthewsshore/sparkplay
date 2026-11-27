/**
 * The background build of a rescued game's full idea (2026-11-27, Matt): when a launch passed
 * only as a simpler version, the full idea is tried again in the background as an edit of the
 * launched game (it starts from that working game, with what QA kept failing on). If it passes,
 * the game gets a new version ("Your full game is ready!"); if not, the simpler version stays.
 *
 * Capped, so it can never run away: one background build per game (a few attempts, stopping
 * early when one fails the same way as the last), a monthly budget per family and a daily budget
 * for everyone. The caps are settings (environment variables).
 */
import { and, eq, gte, sql } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { builds, games, kids } from '@/db/schema';
import type { BuildRescue } from './builder';
import { requestBuild, type BuildRunner } from './runner';

export interface BackgroundCaps {
  /** Dollars all background builds may spend in a day (UTC). */
  dailyUsd: number;
  /** Dollars one family's background builds may spend in a month (UTC). */
  familyMonthlyUsd: number;
}

export function backgroundCaps(
  env: Record<string, string | undefined> = process.env,
): BackgroundCaps {
  const dollars = (value: string | undefined, fallback: number) => {
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 && value !== undefined && value !== '' ? n : fallback;
  };
  return {
    dailyUsd: dollars(env.SPARKPLAY_BACKGROUND_DAILY_USD, 25),
    familyMonthlyUsd: dollars(env.SPARKPLAY_BACKGROUND_FAMILY_MONTHLY_USD, 10),
  };
}

/** What the background build asks the coder: the full idea, with what kept failing. */
export function fullIdeaRequest(rescue: BuildRescue): string {
  const failed = rescue.failedWith.slice(0, 6).map((f) => `- ${f}`);
  return `This game launched as a simpler version because the full idea kept failing QA (what was made simpler: "${rescue.note}"). Make it the full game the kid asked for, as the plan describes, while keeping everything that works now.${failed.length ? `\n\nWhat kept failing before:\n${failed.join('\n')}` : ''}`;
}

export type BackgroundStart =
  { started: true; buildId: string } | { started: false; reason: string };

/** Starts the background build of a rescued game's full idea, if the caps allow it. */
export async function startBackground(
  db: Db,
  runner: BuildRunner,
  gameId: string,
  rescue: BuildRescue,
  caps: BackgroundCaps = backgroundCaps(),
  now = new Date(),
): Promise<BackgroundStart> {
  const [game] = await db
    .select({ id: games.id, parentId: kids.parentId, spec: games.launchSpec })
    .from(games)
    .innerJoin(kids, eq(kids.id, games.kidId))
    .where(eq(games.id, gameId));
  if (!game?.spec) return { started: false, reason: 'The game has no launched plan.' };
  // One background build per game: once it has had its try, the simpler version is the game.
  const [tried] = await db
    .select({ id: builds.id })
    .from(builds)
    .where(and(eq(builds.gameId, gameId), eq(builds.background, true)));
  if (tried) return { started: false, reason: 'This game already had its background build.' };
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const spent = async (since: Date, parentId?: string) => {
    const [row] = await db
      .select({ usd: sql<number>`coalesce(sum(${builds.costUsd}), 0)`.mapWith(Number) })
      .from(builds)
      .innerJoin(games, eq(games.id, builds.gameId))
      .innerJoin(kids, eq(kids.id, games.kidId))
      .where(
        and(
          eq(builds.background, true),
          gte(builds.createdAt, since),
          ...(parentId ? [eq(kids.parentId, parentId)] : []),
        ),
      );
    return row?.usd ?? 0;
  };
  if ((await spent(day)) >= caps.dailyUsd)
    return { started: false, reason: "Today's background budget is used up." };
  if ((await spent(month, game.parentId)) >= caps.familyMonthlyUsd)
    return { started: false, reason: "This family's background budget for the month is used up." };
  const request = await requestBuild(db, runner, {
    gameId,
    kind: 'edit',
    spec: game.spec,
    request: fullIdeaRequest(rescue),
    background: true,
  });
  return request.build
    ? { started: true, buildId: request.build.id }
    : { started: false, reason: request.error };
}
