/**
 * Wellbeing flags need a person fast (TASKS.md, roadmap G-3). When Pixel flags something a kid
 * said about their safety or wellbeing ("my dad hits me", "I want to hurt myself"), the
 * trust-and-safety owner sees it at once: a red alert at the top of every admin page until each
 * flag is marked reviewed (`WellbeingBanner`, read with `unreviewedWellbeingFlags`), and a
 * `[wellbeing]` line in the server log.
 *
 * The parent is never alerted: the parent may be the problem, and what parents see waits for the
 * privacy lawyer (roadmap gate G6). An email alert waits for the owners to pick a provider.
 */
import { and, count, eq, isNull, min } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { safetyEvents } from '@/db/schema';

/** Pixel's safety event kind for a wellbeing disclosure (`SafetyEvent.kind`). */
export const WELLBEING_KIND = 'flag';

/** Where the owners read wellbeing flags. */
export const WELLBEING_ADMIN_PATH = '/admin/safety?kind=flag';

/**
 * Logs new wellbeing flags among a conversation's new safety events (the admin alert itself reads
 * the stored, unreviewed flags). Returns how many there were. The log line holds no kid's words.
 */
export function alertWellbeing(
  events: readonly { kind: string }[],
  context: { kidAge: number },
  log: Pick<Console, 'log'> = console,
): number {
  const flags = events.filter((e) => e.kind === WELLBEING_KIND).length;
  if (flags > 0)
    log.log(
      `[wellbeing] ${flags} new flag(s), kid age ${context.kidAge}: see ${WELLBEING_ADMIN_PATH}`,
    );
  return flags;
}

/** Wellbeing flags not yet marked reviewed, and when the oldest arrived (the admin alert). */
export async function unreviewedWellbeingFlags(
  db: Db,
): Promise<{ count: number; oldest: Date | null }> {
  const [row] = await db
    .select({ n: count(), oldest: min(safetyEvents.createdAt) })
    .from(safetyEvents)
    .where(and(eq(safetyEvents.kind, WELLBEING_KIND), isNull(safetyEvents.reviewedAt)));
  return { count: row?.n ?? 0, oldest: row?.oldest ?? null };
}
