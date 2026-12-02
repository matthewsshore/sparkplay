/**
 * Speed lines in the server log (started once per server by `src/instrumentation.ts`), so slow
 * spots can be measured on the real server rather than guessed:
 *
 * - `req`: each request, with the server action's name, the status and how long it took. Files
 *   and the build screen's polling are only logged when slow, so they don't flood the log.
 * - `freeze`: the server couldn't answer anyone for this long (work blocking Node's one thread,
 *   like QA's static check). Every kid's tap waits through it.
 * - `health`: once a minute while busy (every 10 minutes when idle): CPU, memory, load, the
 *   slowest event-loop stall, requests and builds running.
 *
 * Lines start with `[perf] <time>` and use `key=value`, so `pnpm perf` can summarize them.
 */
import { subscribe, unsubscribe } from 'node:diagnostics_channel';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { cpus, freemem, loadavg, totalmem } from 'node:os';
import { join } from 'node:path';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { singleton } from '@/singleton';
import { routeOf } from './route';

export type PerfFields = Record<string, string | number | undefined>;

/** One `[perf]` line: the time, what happened, then `key=value` pairs (spaces removed). */
export function perfLine(what: string, fields: PerfFields, now = new Date()): string {
  const pairs = Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${String(v).replace(/\s+/g, '_')}`);
  return `[perf] ${now.toISOString()} ${what} ${pairs.join(' ')}`.trimEnd();
}

/** Requests that are only worth a line when slow: files and polling. */
export function isQuiet(route: string, method: string): boolean {
  if (method !== 'GET' && method !== 'HEAD') return false;
  return (
    route.startsWith('/_next/') ||
    route.startsWith('/bundles/') ||
    route.startsWith('/made/') ||
    route.startsWith('/api/builds/') ||
    /\.[a-z0-9]{2,5}$/i.test(route)
  );
}

/** How slow a quiet request must be to be logged. */
export const QUIET_SLOW_MS = 500;
/** A stall of the event loop this long or longer is logged as a freeze. */
export const FREEZE_MS = 200;

/**
 * Server action names by id, from the build's manifest (`next build`; under `next dev` it moves
 * and changes as files are edited, so it's re-read when an id is missing, at most every 10 s).
 */
export function actionNames(appDir: string): (id: string) => string | undefined {
  const paths = [
    join(appDir, '.next', 'server', 'server-reference-manifest.json'),
    join(appDir, '.next', 'dev', 'server', 'server-reference-manifest.json'),
  ];
  let names = new Map<string, string>();
  let readAt = -Infinity;
  let readMtime = 0;
  const read = () => {
    readAt = Date.now();
    const path = paths.find((p) => existsSync(p));
    if (!path) return;
    try {
      const mtime = statSync(path).mtimeMs;
      if (mtime === readMtime) return;
      readMtime = mtime;
      const manifest = JSON.parse(readFileSync(path, 'utf8')) as {
        node?: Record<string, { exportedName?: string }>;
      };
      names = new Map(
        Object.entries(manifest.node ?? {}).flatMap(([id, entry]) =>
          entry.exportedName ? [[id, entry.exportedName] as const] : [],
        ),
      );
    } catch {
      // A manifest being written: try again later.
    }
  };
  return (id) => {
    if (!names.has(id) && Date.now() - readAt > 10_000) read();
    return names.get(id) ?? (id ? id.slice(0, 8) : undefined);
  };
}

/**
 * Numbers about the server itself (builds running), added to freeze and health lines. Shared
 * through `singleton`: the build runner and this logger are in different Next.js bundles.
 */
const gauges = () => singleton('perf-gauges', () => new Map<string, () => number>());
export function setPerfGauge(name: string, read: () => number): void {
  gauges().set(name, read);
}
function gaugeFields(): PerfFields {
  const out: PerfFields = {};
  for (const [name, read] of gauges()) {
    try {
      out[name] = read();
    } catch {
      // A gauge that can't be read is left out.
    }
  }
  return out;
}

const percentile = (sorted: number[], p: number) =>
  sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]! : 0;

/** Starts the speed lines. Returns a function that stops them (for tests). */
export function startPerfLogging(
  options: { appDir?: string; log?: (line: string) => void } = {},
): () => void {
  const log = options.log ?? ((line: string) => console.log(line));
  const nameOf = actionNames(options.appDir ?? process.cwd());
  const started = new WeakMap<IncomingMessage, number>();
  let windowMs: number[] = [];

  const onStart = (message: unknown) => {
    const { request } = message as { request: IncomingMessage };
    started.set(request, performance.now());
  };
  const onFinish = (message: unknown) => {
    const { request, response } = message as {
      request: IncomingMessage;
      response: ServerResponse;
    };
    const start = started.get(request);
    if (start === undefined) return;
    const ms = Math.round(performance.now() - start);
    const method = request.method ?? 'GET';
    const route = routeOf(request.url ?? '/');
    windowMs.push(ms);
    if (isQuiet(route, method) && ms < QUIET_SLOW_MS) return;
    const actionId = request.headers['next-action'];
    log(
      perfLine('req', {
        method,
        route,
        action: typeof actionId === 'string' ? nameOf(actionId) : undefined,
        rsc: request.headers.rsc === '1' && typeof actionId !== 'string' ? 1 : undefined,
        status: response.statusCode,
        ms,
      }),
    );
  };
  subscribe('http.server.request.start', onStart);
  subscribe('http.server.response.finish', onFinish);

  // Freezes: a short timer that should fire every 50 ms; a late one means the thread was busy.
  const TICK = 50;
  let last = performance.now();
  const ticker = setInterval(() => {
    const now = performance.now();
    const stalled = Math.round(now - last - TICK);
    last = now;
    if (stalled >= FREEZE_MS) log(perfLine('freeze', { ms: stalled, ...gaugeFields() }));
  }, TICK);
  ticker.unref();

  // Health: once a minute while there were requests or freezes, every 10 minutes otherwise.
  const loop = monitorEventLoopDelay({ resolution: 20 });
  loop.enable();
  let cpuBefore = process.cpuUsage();
  let wallBefore = performance.now();
  let quietMinutes = 0;
  const health = setInterval(() => {
    const maxStall = Math.round(loop.max / 1e6);
    const busy = windowMs.length > 0 || maxStall >= FREEZE_MS;
    quietMinutes = busy ? 0 : quietMinutes + 1;
    if (busy || quietMinutes >= 10) {
      quietMinutes = 0;
      const cpu = process.cpuUsage(cpuBefore);
      const wall = performance.now() - wallBefore;
      const sorted = [...windowMs].sort((a, b) => a - b);
      const mb = (bytes: number) => Math.round(bytes / 1024 / 1024);
      log(
        perfLine('health', {
          // This process's CPU, in percent of one core (200 = two cores busy).
          cpu: Math.round(((cpu.user + cpu.system) / 1000 / wall) * 100),
          cores: cpus().length,
          load: loadavg()[0]!.toFixed(2),
          mem_used: mb(totalmem() - freemem()),
          mem_total: mb(totalmem()),
          rss: mb(process.memoryUsage().rss),
          loop_p99: Math.round(loop.percentile(99) / 1e6),
          loop_max: maxStall,
          reqs: windowMs.length,
          req_p90: sorted.length ? percentile(sorted, 0.9) : undefined,
          ...gaugeFields(),
        }),
      );
      cpuBefore = process.cpuUsage();
      wallBefore = performance.now();
    }
    windowMs = [];
    loop.reset();
  }, 60_000);
  health.unref();

  return () => {
    clearInterval(ticker);
    clearInterval(health);
    loop.disable();
    unsubscribe('http.server.request.start', onStart);
    unsubscribe('http.server.response.finish', onFinish);
  };
}
