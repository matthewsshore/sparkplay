/** Runs once when the server starts (Next.js): the speed lines in the server log (`@/perf/server`). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.SPARKPLAY_PERF_LOG === 'off') return;
  const { startPerfLogging } = await import('./perf/server');
  startPerfLogging();
}
