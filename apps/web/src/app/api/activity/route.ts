/** Activity events from the kid's browser (game runs, errors, voice input); see `@/activity`. */
import { parseActivity, recordActivity } from '@/activity/activity';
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
  const ok = await recordActivity(await getDb(), kid ?? null, event);
  return new Response(null, { status: ok ? 204 : 403 });
}
