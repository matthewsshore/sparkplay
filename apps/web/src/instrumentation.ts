/**
 * Runs once when the server starts (Next.js): opens the database (so the first kid's tap doesn't
 * wait ~2 s for it, `@/db/warm`) and starts the speed lines in the server log (`@/perf/server`).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  // `next build` loads this too; only a running server needs the database.
  if (process.env.NEXT_PHASE === 'phase-production-build') return;
  if (process.env.SPARKPLAY_PERF_LOG !== 'off') {
    const { startPerfLogging } = await import('./perf/server');
    startPerfLogging();
  }
  const { warmDb } = await import('./db/warm');
  void warmDb();
}
