/**
 * The admin view's data: builds and failures, QA reports, AI cost per kind of build, and safety
 * events waiting for review. Read-only except marking safety events reviewed.
 */
import { and, count, desc, eq, gte, isNotNull, isNull, sql, sum } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { builds, conversations, games, kids, parents, safetyEvents } from '@/db/schema';

/** Admins: emails in `SPARKPLAY_ADMIN_EMAILS`. In dev with no list set, any signed-in parent. */
export function isAdmin(
  email: string | undefined,
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (!email) return false;
  const list = (env.SPARKPLAY_ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (list.length === 0) return env.NODE_ENV !== 'production';
  return list.includes(email.toLowerCase());
}

export interface CostRow {
  kind: 'sneak-peek' | 'launch' | 'edit';
  builds: number;
  passed: number;
  failed: number;
  totalUsd: number;
  /** Average cost per build that passed (what a sneak peek / launch / edit costs). */
  perPassedUsd: number;
}

export async function costByKind(db: Db): Promise<CostRow[]> {
  const rows = await db
    .select({
      kind: builds.kind,
      builds: count(),
      passed: sql<number>`count(*) filter (where ${builds.status} = 'passed')::int`,
      failed: sql<number>`count(*) filter (where ${builds.status} = 'failed')::int`,
      totalUsd: sum(builds.costUsd).mapWith(Number),
    })
    .from(builds)
    .groupBy(builds.kind);
  return (['sneak-peek', 'launch', 'edit'] as const).map((kind) => {
    const r = rows.find((x) => x.kind === kind);
    const totalUsd = r?.totalUsd ?? 0;
    const passed = r?.passed ?? 0;
    return {
      kind,
      builds: r?.builds ?? 0,
      passed,
      failed: r?.failed ?? 0,
      totalUsd,
      perPassedUsd: passed > 0 ? totalUsd / passed : 0,
    };
  });
}

export interface BuildRow {
  build: typeof builds.$inferSelect;
  gameTitle: string;
}

export async function recentBuilds(
  db: Db,
  options: { status?: 'queued' | 'running' | 'passed' | 'failed'; limit?: number } = {},
): Promise<BuildRow[]> {
  const rows = await db
    .select({ build: builds, gameTitle: games.title })
    .from(builds)
    .innerJoin(games, eq(games.id, builds.gameId))
    .where(options.status ? eq(builds.status, options.status) : undefined)
    .orderBy(desc(builds.createdAt))
    .limit(options.limit ?? 100);
  return rows;
}

export async function getBuild(db: Db, buildId: string): Promise<BuildRow | undefined> {
  if (!/^[0-9a-f-]{36}$/i.test(buildId)) return undefined;
  const [row] = await db
    .select({ build: builds, gameTitle: games.title })
    .from(builds)
    .innerJoin(games, eq(games.id, builds.gameId))
    .where(eq(builds.id, buildId));
  return row;
}

export interface SafetyRow {
  event: typeof safetyEvents.$inferSelect;
  kidAge: number;
  gameTitle: string | null;
}

/** Safety events, unreviewed first by default. Kids are shown by age only, never by name. */
export async function safetyQueue(
  db: Db,
  options: { reviewed?: boolean; limit?: number } = {},
): Promise<SafetyRow[]> {
  return db
    .select({ event: safetyEvents, kidAge: kids.age, gameTitle: games.title })
    .from(safetyEvents)
    .innerJoin(kids, eq(kids.id, safetyEvents.kidId))
    .leftJoin(games, eq(games.id, safetyEvents.gameId))
    .where(
      options.reviewed
        ? sql`${safetyEvents.reviewedAt} is not null`
        : isNull(safetyEvents.reviewedAt),
    )
    .orderBy(desc(safetyEvents.createdAt))
    .limit(options.limit ?? 100);
}

export async function markReviewed(db: Db, eventId: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return false;
  const updated = await db
    .update(safetyEvents)
    .set({ reviewedAt: new Date() })
    .where(and(eq(safetyEvents.id, eventId), isNull(safetyEvents.reviewedAt)))
    .returning({ id: safetyEvents.id });
  return updated.length > 0;
}

export interface Overview {
  games: number;
  launched: number;
  activeBuilds: number;
  failedBuilds: number;
  unreviewedSafety: number;
}

export async function overview(db: Db): Promise<Overview> {
  const [g] = await db
    .select({
      games: count(),
      launched: sql<number>`count(*) filter (where ${games.status} = 'launched')::int`,
    })
    .from(games);
  const [b] = await db
    .select({
      active: sql<number>`count(*) filter (where ${builds.status} in ('queued', 'running'))::int`,
      failed: sql<number>`count(*) filter (where ${builds.status} = 'failed')::int`,
    })
    .from(builds);
  const [s] = await db
    .select({ n: count() })
    .from(safetyEvents)
    .where(isNull(safetyEvents.reviewedAt));
  return {
    games: g?.games ?? 0,
    launched: g?.launched ?? 0,
    activeBuilds: b?.active ?? 0,
    failedBuilds: b?.failed ?? 0,
    unreviewedSafety: s?.n ?? 0,
  };
}

/** A QA report's failures, for a readable list (reports are free-form JSON). */
export function qaFailures(
  report: unknown,
): { severity: string; message: string; layer?: string }[] {
  const failures = (report as { failures?: unknown } | null)?.failures;
  if (!Array.isArray(failures)) return [];
  return failures.map((f) => {
    const o = (f ?? {}) as Record<string, unknown>;
    return {
      severity: typeof o.severity === 'string' ? o.severity : 'unknown',
      message: typeof o.message === 'string' ? o.message : JSON.stringify(o),
      ...(typeof o.layer === 'string' && { layer: o.layer }),
    };
  });
}

/**
 * What Pixel's conversations cost: designing games (Pixel's model) and change requests after
 * launch (the edit classifier). Totals, counts and the average per conversation.
 */
export async function pixelChatCost(
  db: Db,
  phase: 'design' | 'edit' = 'design',
): Promise<{ conversations: number; totalUsd: number; perConversationUsd: number }> {
  const [row] = await db
    .select({ n: count(), total: sum(conversations.costUsd).mapWith(Number) })
    .from(conversations)
    .where(eq(conversations.phase, phase));
  const n = row?.n ?? 0;
  const totalUsd = row?.total ?? 0;
  return { conversations: n, totalUsd, perConversationUsd: n > 0 ? totalUsd / n : 0 };
}

export interface Kpis {
  activeFamilies: number;
  gamesLaunched: number;
  sneakPeeksBuilt: number;
  /** Builds that passed QA on the first attempt, of all finished builds (0..1; null if none). */
  firstTryRate: number | null;
  /** AI cost of everything built for launched games (sneak peeks included), per launched game. */
  costPerLaunch: number | null;
}

/** The admin overview's tiles, for activity since `since` (all time without it). */
export async function kpis(db: Db, since?: Date): Promise<Kpis> {
  const inRange = since ? gte(builds.createdAt, since) : undefined;
  const [families] = await db
    .select({ n: count() })
    .from(parents)
    .where(isNotNull(parents.consentAt));
  const [b] = await db
    .select({
      launches: sql<number>`count(*) filter (where ${builds.kind} = 'launch' and ${builds.status} = 'passed')::int`,
      peeks: sql<number>`count(*) filter (where ${builds.kind} = 'sneak-peek' and ${builds.status} = 'passed')::int`,
      finished: sql<number>`count(*) filter (where ${builds.status} in ('passed', 'failed'))::int`,
      firstTry: sql<number>`count(*) filter (where ${builds.status} = 'passed' and ${builds.attempts} <= 1)::int`,
    })
    .from(builds)
    .where(inRange);
  const [launchedCost] = await db
    .select({
      games: sql<number>`count(distinct ${builds.gameId})::int`,
      total: sum(builds.costUsd).mapWith(Number),
    })
    .from(builds)
    .innerJoin(games, eq(games.id, builds.gameId))
    .where(and(eq(games.status, 'launched'), inRange));
  return {
    activeFamilies: families?.n ?? 0,
    gamesLaunched: b?.launches ?? 0,
    sneakPeeksBuilt: b?.peeks ?? 0,
    firstTryRate: b && b.finished > 0 ? b.firstTry / b.finished : null,
    costPerLaunch:
      launchedCost && launchedCost.games > 0
        ? (launchedCost.total ?? 0) / launchedCost.games
        : null,
  };
}

/** The moment `days` days ago (for "last 7 days" style ranges). */
export function daysAgo(days: number, now: Date = new Date()): Date {
  return new Date(now.getTime() - days * 86_400_000);
}
