/**
 * What parents see and decide: their kids' games and build history, and launches waiting for
 * their OK. Everything is scoped to the parent, so a parent only reaches their own kids' games.
 */
import { and, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { builds, games, kids, parents, versions } from '@/db/schema';
import { requestBuild, type BuildRunner } from '@/builds/runner';
import { launchAllowance } from '@/kid/allowances';
import { getDesign } from '@/kid/games';

export interface ParentGame {
  game: typeof games.$inferSelect;
  kidName: string;
  versions: number;
  builds: (typeof builds.$inferSelect)[];
}

/** A kid's games with their build history (newest first). */
export async function kidGamesForParent(
  db: Db,
  parentId: string,
  kidId: string,
): Promise<ParentGame[] | undefined> {
  const [kid] = await db
    .select()
    .from(kids)
    .where(and(eq(kids.id, kidId), eq(kids.parentId, parentId)));
  if (!kid) return undefined;
  const list = await db
    .select()
    .from(games)
    .where(eq(games.kidId, kid.id))
    .orderBy(desc(games.updatedAt));
  if (list.length === 0) return [];
  const ids = list.map((g) => g.id);
  const [buildRows, versionRows] = await Promise.all([
    db.select().from(builds).where(inArray(builds.gameId, ids)).orderBy(desc(builds.createdAt)),
    db.select({ gameId: versions.gameId }).from(versions).where(inArray(versions.gameId, ids)),
  ]);
  return list.map((game) => ({
    game,
    kidName: kid.name,
    versions: versionRows.filter((v) => v.gameId === game.id).length,
    builds: buildRows.filter((b) => b.gameId === game.id),
  }));
}

export async function setApproveLaunches(db: Db, parentId: string, on: boolean): Promise<void> {
  await db.update(parents).set({ approveLaunches: on }).where(eq(parents.id, parentId));
}

/** Launches waiting for this parent's OK. */
export async function pendingLaunches(
  db: Db,
  parentId: string,
): Promise<{ gameId: string; title: string; kidName: string; requestedAt: Date }[]> {
  const rows = await db
    .select({ game: games, kidName: kids.name })
    .from(games)
    .innerJoin(kids, eq(kids.id, games.kidId))
    .where(and(eq(kids.parentId, parentId), isNotNull(games.launchRequestedAt)))
    .orderBy(games.launchRequestedAt);
  return rows.map((r) => ({
    gameId: r.game.id,
    title: r.game.title,
    kidName: r.kidName,
    requestedAt: r.game.launchRequestedAt!,
  }));
}

export type DecideResult = { ok: true; error?: undefined } | { ok?: undefined; error: string };

/** Approves (starts the launch build) or declines a waiting launch. */
export async function decideLaunch(
  db: Db,
  runner: BuildRunner,
  parentId: string,
  gameId: string,
  approve: boolean,
): Promise<DecideResult> {
  const [row] = await db
    .select({ game: games })
    .from(games)
    .innerJoin(kids, eq(kids.id, games.kidId))
    .where(and(eq(games.id, gameId), eq(kids.parentId, parentId)));
  const game = row?.game;
  if (!game?.launchRequestedAt) return { error: 'That launch is not waiting for you.' };
  if (approve && (await launchAllowance(db, game.kidId)).left === 0)
    return { error: 'No launches left this month. Allow more launches first.' };
  await db.update(games).set({ launchRequestedAt: null }).where(eq(games.id, game.id));
  if (!approve) return { ok: true };
  const design = await getDesign(db, game);
  if (!design?.spec) return { error: 'The game plan is not ready.' };
  const build = await requestBuild(db, runner, {
    gameId: game.id,
    kind: 'launch',
    spec: design.spec,
  });
  return build.error ? { error: build.error } : { ok: true };
}
