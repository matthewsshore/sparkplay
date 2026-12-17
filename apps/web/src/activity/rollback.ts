/**
 * Rolling back a bad game version. When the version kids are playing keeps failing to load
 * (`load-failed` play signals since it became the current version, `play-signals.ts`), the game
 * goes back to the newest earlier version that loads, as a new "restore" version (the same way a
 * kid's undo works, `kid/versions.ts`), and the rollback is logged: a `version-rollback` activity
 * event (shown in `/admin/versions`) and a line in the server log.
 *
 * The check runs on the server each time a launched game reports a load failure.
 */
import { and, desc, eq, gte, inArray, ne } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { activityEvents, games, versions } from '@/db/schema';
import { playableVersions, restoreVersion } from '@/kid/versions';
import { signalsByVersion, type VersionSignals } from './play-signals';

/**
 * When a version counts as failing to load: at least `minFailed` load failures, and at least
 * `failRate` of the times it was opened. A single failure (one kid's flaky connection) never
 * rolls a game back.
 */
export const ROLLBACK_THRESHOLD = { minFailed: 3, failRate: 0.5 } as const;

/** The activity event kind of a rollback (written by the server only, never sent by a browser). */
export const ROLLBACK_KIND = 'version-rollback';

/** A version's id in the play signals: the build whose bundle it plays. */
export const signalVersion = (bundleKey: string) => bundleKey.split('/').at(-1) ?? bundleKey;

/** Whether a version's signals show it failing to load (`ROLLBACK_THRESHOLD`). */
export function failingToLoad(v: Pick<VersionSignals, 'opened' | 'loadFailed'> | undefined) {
  if (!v || v.opened === 0) return false;
  return (
    v.loadFailed >= ROLLBACK_THRESHOLD.minFailed &&
    v.loadFailed / v.opened >= ROLLBACK_THRESHOLD.failRate
  );
}

export interface RollbackLog {
  /** The version number that was failing, and the one the game went back to. */
  from: number;
  to: number;
  /** The new restore version's number. */
  restoredAs: number;
  /** The failing bundle's id (the build), as in the play signals. */
  version: string;
  opened: number;
  loadFailed: number;
  errors: Record<string, number>;
  threshold: typeof ROLLBACK_THRESHOLD;
}

/** Launched-game signals for these bundles (optionally since a time). */
async function signalsFor(db: Db, gameId: string, bundles: string[], since?: Date) {
  const rows = await db
    .select({
      kind: activityEvents.kind,
      gameId: activityEvents.gameId,
      data: activityEvents.data,
    })
    .from(activityEvents)
    .where(
      and(
        eq(activityEvents.gameId, gameId),
        eq(activityEvents.kind, 'play-signal'),
        since ? gte(activityEvents.createdAt, since) : undefined,
      ),
    );
  const wanted = new Set(bundles);
  return signalsByVersion(
    rows.filter((r) => r.data.context !== 'sneak-peek' && wanted.has(String(r.data.version))),
  );
}

// One check at a time per game, so two failures arriving together roll back once.
const checking = new Set<string>();

/**
 * Rolls a launched game back when its current version keeps failing to load. Returns what was
 * logged, or null when nothing was rolled back (the version loads, there's too little to go on,
 * no earlier version loads, or a build is running; the next failure checks again).
 */
export async function checkRollback(db: Db, gameId: string): Promise<RollbackLog | null> {
  if (checking.has(gameId)) return null;
  checking.add(gameId);
  try {
    return await rollBackIfFailing(db, gameId);
  } finally {
    checking.delete(gameId);
  }
}

async function rollBackIfFailing(db: Db, gameId: string): Promise<RollbackLog | null> {
  const [game] = await db.select().from(games).where(eq(games.id, gameId));
  if (!game || game.status !== 'launched') return null;
  const history = await playableVersions(db, game);
  const current = history[0]?.version;
  if (!current) return null;
  const bundle = signalVersion(current.bundleKey);
  // Only what happened since this became the current version: an old bundle brought back is
  // judged afresh.
  const [now] = await signalsFor(db, gameId, [bundle], current.createdAt);
  if (!failingToLoad(now)) return null;

  // The newest earlier version with a different bundle that hasn't failed to load itself.
  const earlier = history
    .slice(1)
    .map((e) => e.version)
    .filter((v) => signalVersion(v.bundleKey) !== bundle);
  const past = await signalsFor(
    db,
    gameId,
    earlier.map((v) => signalVersion(v.bundleKey)),
  );
  const target = earlier.find(
    (v) => !failingToLoad(past.find((s) => s.version === signalVersion(v.bundleKey))),
  );
  if (!target) return null;

  const restored = await restoreVersion(db, game, target.id);
  if (!restored.version) return null;
  const log: RollbackLog = {
    from: current.number,
    to: target.number,
    restoredAs: restored.version.number,
    version: bundle,
    opened: now!.opened,
    loadFailed: now!.loadFailed,
    errors: now!.errors,
    threshold: ROLLBACK_THRESHOLD,
  };
  await db
    .insert(activityEvents)
    .values({ gameId, kind: ROLLBACK_KIND, data: { ...log } as Record<string, unknown> });
  console.warn(
    `[rollback] game ${gameId}: version ${log.from} failed to load ${log.loadFailed} of ${log.opened} times; went back to version ${log.to} (now version ${log.restoredAs})`,
  );
  return log;
}

/** Recent rollbacks, newest first, for the admin view. */
export async function recentRollbacks(db: Db, limit = 50) {
  const rows = await db
    .select({ event: activityEvents, gameTitle: games.title })
    .from(activityEvents)
    .innerJoin(games, eq(games.id, activityEvents.gameId))
    .where(eq(activityEvents.kind, ROLLBACK_KIND))
    .orderBy(desc(activityEvents.createdAt))
    .limit(limit);
  return rows.map((r) => ({
    at: r.event.createdAt,
    gameId: r.event.gameId!,
    gameTitle: r.gameTitle,
    log: r.event.data as unknown as RollbackLog,
  }));
}

/** The time this many days ago. */
export const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 3600 * 1000);

export interface VersionHealth extends VersionSignals {
  gameTitle: string;
  /** The version numbers that play this bundle (a restore shares its bundle). */
  numbers: number[];
  /** Whether this bundle is what the game plays now. */
  current: boolean;
  failing: boolean;
  /** Share of opens that failed, gave up loading, quit early or stalled. */
  badShare: number;
}

/**
 * Every launched game version with play signals since `since`, worst first: the admin view of
 * bad versions. Sneak peeks are left out (they are never rolled back).
 */
export async function versionHealth(db: Db, since: Date): Promise<VersionHealth[]> {
  const events = await db
    .select({
      kind: activityEvents.kind,
      gameId: activityEvents.gameId,
      data: activityEvents.data,
    })
    .from(activityEvents)
    .where(
      and(
        inArray(activityEvents.kind, ['play-signal', 'play-frames']),
        gte(activityEvents.createdAt, since),
      ),
    );
  const signals = signalsByVersion(events.filter((e) => e.data.context !== 'sneak-peek')).filter(
    (v) => v.opened > 0 || v.stalled > 0,
  );
  if (signals.length === 0) return [];
  const gameIds = [...new Set(signals.map((s) => s.gameId))];
  const rows = await db
    .select({ version: versions, gameTitle: games.title })
    .from(versions)
    .innerJoin(games, eq(games.id, versions.gameId))
    .where(and(inArray(versions.gameId, gameIds), ne(versions.kind, 'sneak-peek')))
    .orderBy(desc(versions.number));
  return signals
    .map((s) => {
      const mine = rows.filter((r) => r.version.gameId === s.gameId);
      const latest = mine[0];
      return {
        ...s,
        gameTitle: latest?.gameTitle ?? 'a deleted game',
        numbers: mine
          .filter((r) => signalVersion(r.version.bundleKey) === s.version)
          .map((r) => r.version.number)
          .sort((a, b) => a - b),
        current: !!latest && signalVersion(latest.version.bundleKey) === s.version,
        failing: failingToLoad(s),
        badShare: (s.loadFailed + s.leftLoading + s.earlyQuits + s.stalled) / Math.max(1, s.opened),
      };
    })
    .sort((a, b) => Number(b.failing) - Number(a.failing) || b.badShare - a.badShare);
}
