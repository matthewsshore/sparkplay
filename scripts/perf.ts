/**
 * `pnpm perf [--log <file>] [--since 2h|2026-12-02T09:00] [--top 15]`
 *
 * Sums up the web server's speed lines (`[perf]` in the server log, `apps/web/src/perf/server.ts`):
 * the slowest requests and server actions, freezes, CPU and memory. Reads
 * `apps/web/.data/logs/web.log` by default, which is where both `pnpm web` and the internal
 * server write (older weeks: `--log apps/web/.data/logs/web.log.1.gz`). On the server:
 * `cd ~/sparkplay && pnpm perf --since 1d`.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { parsePerfLine, summarizePerf, type PerfEntry } from './lib/perf-log.ts';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { log: { type: 'string' }, since: { type: 'string' }, top: { type: 'string' } },
  strict: true,
});

/** `2h`, `30m`, `1d` back from now, or a date. */
function since(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const ago = /^(\d+)([mhd])$/.exec(value);
  if (ago)
    return new Date(
      Date.now() - Number(ago[1]) * { m: 60e3, h: 3600e3, d: 86400e3 }[ago[2] as 'm' | 'h' | 'd'],
    );
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    console.error(`--since: "${value}" isn't a time like 2h, 1d or 2026-12-02T09:00`);
    process.exit(1);
  }
  return date;
}

const log =
  values.log ?? join(import.meta.dirname, '..', 'apps', 'web', '.data', 'logs', 'web.log');
if (!existsSync(log)) {
  console.error(`No log at ${log} (start the app with pnpm web, or pass --log).`);
  process.exit(1);
}
// Rotated logs are gzipped (`web.log.1.gz`).
const raw = readFileSync(log);
const entries = (log.endsWith('.gz') ? gunzipSync(raw) : raw)
  .toString('utf8')
  .split('\n')
  .map(parsePerfLine)
  .filter((e): e is PerfEntry => e !== undefined);
const sinceDate = since(values.since);
console.log(
  summarizePerf(entries, {
    ...(sinceDate && { since: sinceDate }),
    ...(values.top && { top: Number(values.top) }),
  }),
);
