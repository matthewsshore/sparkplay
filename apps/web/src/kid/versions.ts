/**
 * A launched game's versions. History only grows: going back to an earlier version adds a new
 * "restore" version with that version's spec and bundle, so the latest version is always the
 * one being played, and later edits build on it.
 */
import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { builds, games, versions } from '@/db/schema';
import type { BuildRescue } from '@/builds/builder';
import type { Game, Version } from './games';

export interface VersionEntry {
  version: Version;
  /** The kid's request, for an edit. */
  request?: string;
  /** Pixel's background build of the full idea (a rescued game), not the kid's change. */
  background?: boolean;
  /** How the launch was rescued (made simpler so it works), with what the kid is told. */
  rescue?: BuildRescue;
}

/** Versions since launch, newest first (sneak peeks are left out). */
export async function playableVersions(db: Db, game: Game): Promise<VersionEntry[]> {
  const rows = await db
    .select({
      version: versions,
      request: builds.request,
      background: builds.background,
      rescue: builds.rescue,
    })
    .from(versions)
    .leftJoin(builds, eq(builds.id, versions.buildId))
    .where(and(eq(versions.gameId, game.id), ne(versions.kind, 'sneak-peek')))
    .orderBy(desc(versions.number));
  return rows.map((r) => ({
    version: r.version,
    ...(r.request && { request: r.request }),
    ...(r.background && { background: true }),
    ...(r.rescue && { rescue: r.rescue }),
  }));
}

/** Words for a version in the history list. */
export function versionLabel(entry: VersionEntry): string {
  const { version } = entry;
  if (version.kind === 'launch') return entry.rescue ? 'Launched (a simpler version)' : 'Launched';
  if (entry.background) return 'Pixel finished your full game';
  if (version.kind === 'restore') return `Went back to version ${version.restoredFrom}`;
  if (version.kind === 'edit') return entry.request ? `Changed: ${entry.request}` : 'Changed';
  return 'Sneak peek';
}

export type RestoreResult =
  { version: Version; error?: undefined } | { version?: undefined; error: string };

/** Makes an earlier version the current one (as a new version). */
export async function restoreVersion(
  db: Db,
  game: Game,
  versionId: string,
): Promise<RestoreResult> {
  if (game.status !== 'launched')
    return { error: 'Only a launched game has versions to go back to.' };
  const history = await playableVersions(db, game);
  const target = history.find((e) => e.version.id === versionId)?.version;
  if (!target) return { error: 'That version was not found.' };
  if (history[0]?.version.id === target.id)
    return { error: "That's already the version you're playing." };
  const [busy] = await db
    .select({ id: builds.id })
    .from(builds)
    .where(and(eq(builds.gameId, game.id), inArray(builds.status, ['queued', 'running'])));
  if (busy) return { error: 'Wait for the change being built to finish first.' };
  const version = await db.transaction(async (tx) => {
    const [last] = await tx
      .select({ number: versions.number })
      .from(versions)
      .where(eq(versions.gameId, game.id))
      .orderBy(desc(versions.number))
      .limit(1);
    const [created] = await tx
      .insert(versions)
      .values({
        gameId: game.id,
        number: (last?.number ?? 0) + 1,
        kind: 'restore',
        restoredFrom: target.number,
        spec: target.spec,
        bundleKey: target.bundleKey,
      })
      .returning();
    await tx.update(games).set({ updatedAt: new Date() }).where(eq(games.id, game.id));
    return created!;
  });
  return { version };
}
