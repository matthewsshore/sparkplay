/**
 * Activity events from the kid's browser (game runs, errors, voice input); see `@/activity`. A load
 * failure in a launched game also checks whether to roll it back (`activity/rollback.ts`).
 */
import { parseActivity, recordActivity } from '@/activity/activity';
import { checkRollback } from '@/activity/rollback';
import { getAuth } from '@/auth/server';
import { getDb } from '@/db/client';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > 8000) return new Response(null, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const event = parseActivity(body);
  if (!event) return new Response(null, { status: 400 });
  const kid = await (await getAuth()).kid();
  const db = await getDb();
  const ok = await recordActivity(db, kid ?? null, event);
  // A launched game failing to load: roll it back if its current version keeps failing.
  if (
    ok &&
    event.gameId &&
    event.kind === 'play-signal' &&
    event.data.signal === 'load-failed' &&
    event.data.context !== 'sneak-peek'
  )
    void checkRollback(db, event.gameId).catch((error: unknown) =>
      console.error('[rollback] check failed', error),
    );
  return new Response(null, { status: ok ? 204 : 403 });
}
