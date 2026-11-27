/**
 * Allowances: how many launches a kid gets each month, and how many sneak peeks and edits each
 * game gets. Only launches count toward the monthly allowance (sneak peeks are capped per game).
 * Usage is counted from builds: failed builds don't count, queued and running ones do (they hold
 * their place). Parents can grant extra launches for the month when a kid asks.
 *
 * Pricing is still open, so the numbers live here, in one place.
 */
import { and, count, eq, gte, inArray, lt, ne, sql, sum } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { allowanceRequests, builds, games, kids } from '@/db/schema';

export const LIMITS = {
  launchesPerMonth: 5,
  sneakPeeksPerGame: 3,
  editsPerGame: 5,
  /** Extra launches a parent grants per request (billing stub). */
  extraPerGrant: 3,
} as const;

/** `YYYY-MM` in UTC. */
export function monthOf(date: Date): string {
  return date.toISOString().slice(0, 7);
}

function monthRange(date: Date): { start: Date; end: Date } {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  return { start, end };
}

/** When this month's launches reset (the 1st of next month, UTC). */
export function resetsOn(now = new Date()): Date {
  return monthRange(now).end;
}

export interface LaunchAllowance {
  used: number;
  limit: number;
  left: number;
  /** A request to a grown-up is waiting. */
  asked: boolean;
}

export async function launchAllowance(
  db: Db,
  kidId: string,
  now = new Date(),
): Promise<LaunchAllowance> {
  const { start, end } = monthRange(now);
  const [usedRow] = await db
    .select({ n: count() })
    .from(builds)
    .innerJoin(games, eq(games.id, builds.gameId))
    .where(
      and(
        eq(games.kidId, kidId),
        eq(builds.kind, 'launch'),
        ne(builds.status, 'failed'),
        gte(builds.createdAt, start),
        lt(builds.createdAt, end),
      ),
    );
  const [extraRow] = await db
    .select({ extra: sum(allowanceRequests.extra).mapWith(Number) })
    .from(allowanceRequests)
    .where(
      and(
        eq(allowanceRequests.kidId, kidId),
        eq(allowanceRequests.month, monthOf(now)),
        eq(allowanceRequests.status, 'granted'),
      ),
    );
  const [pending] = await db
    .select({ id: allowanceRequests.id })
    .from(allowanceRequests)
    .where(and(eq(allowanceRequests.kidId, kidId), eq(allowanceRequests.status, 'pending')));
  const used = usedRow?.n ?? 0;
  const limit = LIMITS.launchesPerMonth + (extraRow?.extra ?? 0);
  return { used, limit, left: Math.max(0, limit - used), asked: Boolean(pending) };
}

export interface GameAllowance {
  sneakPeeks: { used: number; limit: number; left: number };
  edits: { used: number; limit: number; left: number };
}

export async function gameAllowance(db: Db, gameId: string): Promise<GameAllowance> {
  const rows = await db
    .select({ kind: builds.kind, n: count() })
    .from(builds)
    .where(
      and(
        eq(builds.gameId, gameId),
        ne(builds.status, 'failed'),
        inArray(builds.kind, ['sneak-peek', 'edit']),
        // Pixel's background build of a rescued game isn't the kid's change.
        eq(builds.background, false),
      ),
    )
    .groupBy(builds.kind);
  const used = (kind: string) => rows.find((r) => r.kind === kind)?.n ?? 0;
  const make = (u: number, limit: number) => ({ used: u, limit, left: Math.max(0, limit - u) });
  return {
    sneakPeeks: make(used('sneak-peek'), LIMITS.sneakPeeksPerGame),
    edits: make(used('edit'), LIMITS.editsPerGame),
  };
}

export type AskResult = { ok: true; error?: undefined } | { ok?: undefined; error: string };

/** The kid asks a grown-up for more launches this month (one open request at a time). */
export async function askForMoreLaunches(
  db: Db,
  kidId: string,
  gameId: string | undefined,
  now = new Date(),
): Promise<AskResult> {
  const allowance = await launchAllowance(db, kidId, now);
  if (allowance.asked) return { ok: true };
  if (allowance.left > 0) return { error: 'You still have launches left this month!' };
  try {
    await db.insert(allowanceRequests).values({
      kidId,
      month: monthOf(now),
      ...(gameId && { gameId }),
    });
  } catch (error) {
    const e = error as { code?: string; cause?: { code?: string } };
    if ((e.cause?.code ?? e.code) !== '23505') throw error;
  }
  return { ok: true };
}

export interface AllowanceRequestView {
  id: string;
  kidId: string;
  kidName: string;
  gameTitle: string | null;
  used: number;
  createdAt: Date;
}

/** Requests waiting for this parent. */
export async function pendingAllowanceRequests(
  db: Db,
  parentId: string,
  now = new Date(),
): Promise<AllowanceRequestView[]> {
  const rows = await db
    .select({
      id: allowanceRequests.id,
      kidId: kids.id,
      kidName: kids.name,
      gameTitle: games.title,
      createdAt: allowanceRequests.createdAt,
    })
    .from(allowanceRequests)
    .innerJoin(kids, eq(kids.id, allowanceRequests.kidId))
    .leftJoin(games, eq(games.id, allowanceRequests.gameId))
    .where(and(eq(kids.parentId, parentId), eq(allowanceRequests.status, 'pending')))
    .orderBy(allowanceRequests.createdAt);
  return Promise.all(
    rows.map(async (r) => ({ ...r, used: (await launchAllowance(db, r.kidId, now)).used })),
  );
}

/** A parent grants (extra launches for the month) or declines a request. */
export async function decideAllowanceRequest(
  db: Db,
  parentId: string,
  requestId: string,
  grant: boolean,
  now = new Date(),
): Promise<AskResult> {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) return { error: 'That request was not found.' };
  const [row] = await db
    .select({ id: allowanceRequests.id })
    .from(allowanceRequests)
    .innerJoin(kids, eq(kids.id, allowanceRequests.kidId))
    .where(
      and(
        eq(allowanceRequests.id, requestId),
        eq(kids.parentId, parentId),
        eq(allowanceRequests.status, 'pending'),
      ),
    );
  if (!row) return { error: 'That request was not found.' };
  await db
    .update(allowanceRequests)
    .set({
      status: grant ? 'granted' : 'declined',
      extra: grant ? LIMITS.extraPerGrant : 0,
      month: monthOf(now),
      decidedAt: now,
    })
    .where(eq(allowanceRequests.id, requestId));
  return { ok: true };
}

/** For admin totals: launches built this month across all kids. */
export async function launchesThisMonth(db: Db, now = new Date()): Promise<number> {
  const { start, end } = monthRange(now);
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(builds)
    .where(
      and(
        eq(builds.kind, 'launch'),
        ne(builds.status, 'failed'),
        gte(builds.createdAt, start),
        lt(builds.createdAt, end),
      ),
    );
  return row?.n ?? 0;
}
