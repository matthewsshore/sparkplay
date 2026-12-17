/**
 * What parents see and decide: their kids' games and build history, and launches waiting for
 * their OK. Everything is scoped to the parent, so a parent only reaches their own kids' games.
 */
import { and, desc, eq, gte, inArray, isNotNull, notInArray, sql } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { builds, games, kids, parents, safetyEvents, versions } from '@/db/schema';
import { requestBuild, type BuildRunner } from '@/builds/runner';
import { launchAllowance } from '@/kid/allowances';
import { directorFor } from '@/kid/director';
import { getDesign } from '@/kid/games';
import { WELLBEING_KIND } from '@/safety/wellbeing-alerts';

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
  const director = directorFor(design.state, design.spec);
  const build = await requestBuild(db, runner, {
    gameId: game.id,
    kind: 'launch',
    spec: design.spec,
    ...(director?.design && { design: director.design }),
  });
  return build.error ? { error: build.error } : { ok: true };
}

export interface KidOverview {
  id: string;
  name: string;
  age: number;
  games: number;
  launched: number;
  launchesUsed: number;
  launchesLimit: number;
}

/** Each kid with their games and this month's launches (the dashboard's kid cards). */
export async function familyOverview(
  db: Db,
  parentId: string,
  now = new Date(),
): Promise<KidOverview[]> {
  const family = await db
    .select()
    .from(kids)
    .where(eq(kids.parentId, parentId))
    .orderBy(kids.createdAt);
  return Promise.all(
    family.map(async (kid) => {
      const [counts] = await db
        .select({
          games: sql<number>`count(*) filter (where ${games.status} <> 'archived')::int`,
          launched: sql<number>`count(*) filter (where ${games.status} = 'launched')::int`,
        })
        .from(games)
        .where(eq(games.kidId, kid.id));
      const allowance = await launchAllowance(db, kid.id, now);
      return {
        id: kid.id,
        name: kid.name,
        age: kid.age,
        games: counts?.games ?? 0,
        launched: counts?.launched ?? 0,
        launchesUsed: allowance.used,
        launchesLimit: allowance.limit,
      };
    }),
  );
}

export interface RecentGame {
  id: string;
  title: string;
  kidId: string;
  kidName: string;
  status: (typeof games.$inferSelect)['status'];
  createdAt: Date;
  updatedAt: Date;
}

/** The family's games, most recently changed first. */
export async function recentGames(db: Db, parentId: string, limit = 10): Promise<RecentGame[]> {
  return db
    .select({
      id: games.id,
      title: games.title,
      kidId: kids.id,
      kidName: kids.name,
      status: games.status,
      createdAt: games.createdAt,
      updatedAt: games.updatedAt,
    })
    .from(games)
    .innerJoin(kids, eq(kids.id, games.kidId))
    .where(
      and(eq(kids.parentId, parentId), inArray(games.status, ['draft', 'sneak-peek', 'launched'])),
    )
    .orderBy(desc(games.updatedAt))
    .limit(limit);
}

/**
 * What Pixel steered away from for this family's kids lately, by kind (no details). Wellbeing
 * flags are left out: the parent may be the problem, and what parents see about them waits for the
 * privacy lawyer (Matt, 2026-12-17; roadmap gate G6).
 */
export async function safetySummary(
  db: Db,
  parentId: string,
  since: Date,
): Promise<{ kind: string; count: number }[]> {
  return db
    .select({ kind: safetyEvents.kind, count: sql<number>`count(*)::int` })
    .from(safetyEvents)
    .innerJoin(kids, eq(kids.id, safetyEvents.kidId))
    .where(
      and(
        eq(kids.parentId, parentId),
        gte(safetyEvents.createdAt, since),
        notInArray(safetyEvents.kind, ['model-error', WELLBEING_KIND]),
      ),
    )
    .groupBy(safetyEvents.kind);
}
