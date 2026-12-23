/**
 * Opens the app's database when the server starts (`src/instrumentation.ts`) instead of on the
 * first request: PGlite's start and the migrations take ~2 s and block the server, and the
 * first kid to tap after a restart used to wait through it. Writes a `[perf] db-open` line.
 */
import { perfLine } from '@/perf/server';
import { forgetSingleton } from '@/singleton';
import { getDb } from './client';

export async function warmDb(open: () => Promise<unknown> = getDb): Promise<number | undefined> {
  const started = performance.now();
  try {
    await open();
  } catch (error) {
    // The first request opens it again (and shows the error where it's needed).
    forgetSingleton('db');
    console.error('Sparkplay: opening the database at start failed:', error);
    return undefined;
  }
  const ms = Math.round(performance.now() - started);
  if (process.env.SPARKPLAY_PERF_LOG !== 'off') console.log(perfLine('db-open', { ms }));
  return ms;
}
