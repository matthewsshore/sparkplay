/**
 * Sends an activity event from the browser (see `activity.ts`). Fire and forget: losing an event
 * never gets in a kid's way. Uses `keepalive` so events still arrive when the page is leaving.
 */
import type { ActivityKind } from './activity';

export function sendActivity(
  kind: ActivityKind,
  data: Record<string, unknown>,
  gameId?: string,
): void {
  try {
    void fetch('/api/activity', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind, data, ...(gameId && { gameId }) }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // No network or no fetch: skip.
  }
}
