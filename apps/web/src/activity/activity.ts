/**
 * Activity events: what happened while kids used the app (game runs, errors, voice input), sent
 * by the kid's browser and kept for reviewing tests and fixing problems. Everything is checked
 * and trimmed here; voice text is cleaned of personal information like chat messages are.
 */
import { removePersonalInfo } from '@sparkplay/pixel';
import { activityEvents } from '@/db/schema';
import type { Db } from '@/db/client';
import type { Kid } from '@/family/family';
import { getGame } from '@/kid/games';

export const ACTIVITY_KINDS = [
  'play-start',
  'play-end',
  // How smoothly a game ran on the kid's device (frames a second, screen, graphics chip).
  'play-frames',
  // Whether a game version works for kids (`play-signals.ts`): load failures, first frame and
  // input, early quits, stalls. Game and version only.
  'play-signal',
  'game-error',
  'app-error',
  'voice',
  // How long the app took on the kid's device (`components/speed-meter.tsx`): a tap until the
  // screen changed, and a page opening (time to first byte, ready).
  'tap',
  'page-load',
] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export interface ActivityInput {
  kind: ActivityKind;
  gameId?: string;
  data: Record<string, unknown>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The largest event kept (bytes of JSON). */
export const MAX_EVENT_BYTES = 4000;
const MAX_TEXT = 500;

/** Keeps plain values only (strings trimmed, no nesting beyond one level), or null. */
function plain(value: unknown, depth = 0): unknown {
  if (value === null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.slice(0, MAX_TEXT);
  if (depth >= 2) return undefined;
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => plain(v, depth + 1));
  if (typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .slice(0, 20)
        .map(([k, v]) => [k.slice(0, 40), plain(v, depth + 1)])
        .filter(([, v]) => v !== undefined),
    );
  return undefined;
}

/** A valid event from a request body, or null. */
export function parseActivity(body: unknown): ActivityInput | null {
  if (typeof body !== 'object' || body === null) return null;
  const { kind, gameId, data } = body as Record<string, unknown>;
  if (typeof kind !== 'string' || !(ACTIVITY_KINDS as readonly string[]).includes(kind))
    return null;
  if (gameId !== undefined && (typeof gameId !== 'string' || !UUID.test(gameId))) return null;
  const clean = plain(data ?? {});
  if (typeof clean !== 'object' || clean === null || Array.isArray(clean)) return null;
  const record = clean as Record<string, unknown>;
  // Voice text is cleaned of personal information, like chat messages.
  if (kind === 'voice' && typeof record.heard === 'string')
    record.heard = removePersonalInfo(record.heard).text;
  if (JSON.stringify(record).length > MAX_EVENT_BYTES) return null;
  return { kind: kind as ActivityKind, ...(gameId && { gameId }), data: record };
}

/** Stores an event for the kid playing on this device (a game must be theirs). */
export async function recordActivity(
  db: Db,
  kid: Kid | null,
  input: ActivityInput,
): Promise<boolean> {
  let gameId: string | null = null;
  if (input.gameId) {
    if (!kid || !(await getGame(db, kid, input.gameId))) return false;
    gameId = input.gameId;
  }
  await db.insert(activityEvents).values({
    kidId: kid?.id ?? null,
    gameId,
    kind: input.kind,
    data: input.data,
  });
  return true;
}
