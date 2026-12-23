/**
 * Reads the `[perf]` lines the web server writes (`apps/web/src/perf/server.ts`) and sums them up:
 * the slowest routes and server actions, freezes (and how many builds were running), the
 * server's CPU and memory, and how long the database took to open at each start.
 */

export interface PerfEntry {
  time: Date;
  what: string;
  fields: Record<string, string>;
}

const LINE = /^\[perf\] (\S+) (\S+)(.*)$/;

export function parsePerfLine(line: string): PerfEntry | undefined {
  const m = LINE.exec(line.trim());
  if (!m) return undefined;
  const time = new Date(m[1]!);
  if (Number.isNaN(time.getTime())) return undefined;
  const fields: Record<string, string> = {};
  for (const pair of m[3]!.trim().split(/\s+/)) {
    const eq = pair.indexOf('=');
    if (eq > 0) fields[pair.slice(0, eq)] = pair.slice(eq + 1);
  }
  return { time, what: m[2]!, fields };
}

const n = (v: string | undefined) => (v === undefined ? NaN : Number(v));

function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? 0;
}

const ms = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`);
const pad = (s: string, w: number) => (s.length >= w ? s : s + ' '.repeat(w - s.length));
const lpad = (s: string, w: number) => (s.length >= w ? s : ' '.repeat(w - s.length) + s);

/** A plain-text summary of the entries since `since` (all when not given). */
export function summarizePerf(
  entries: PerfEntry[],
  options: { since?: Date; top?: number } = {},
): string {
  const list = options.since ? entries.filter((e) => e.time >= options.since!) : entries;
  if (list.length === 0)
    return 'No [perf] lines found (is the server running a version with speed logging?).';
  const top = options.top ?? 15;
  const out: string[] = [
    `Speed from ${list[0]!.time.toISOString()} to ${list.at(-1)!.time.toISOString()}`,
    '',
  ];

  const reqs = list.filter((e) => e.what === 'req' && Number.isFinite(n(e.fields.ms)));
  const groups = new Map<string, number[]>();
  for (const e of reqs) {
    const name = `${e.fields.method ?? '?'} ${e.fields.route ?? '?'}${e.fields.action ? ` ${e.fields.action}` : ''}`;
    groups.set(name, [...(groups.get(name) ?? []), n(e.fields.ms)]);
  }
  const rows = [...groups]
    .map(([name, xs]) => ({
      name,
      count: xs.length,
      p50: quantile(xs, 0.5),
      p90: quantile(xs, 0.9),
      max: Math.max(...xs),
    }))
    .sort((a, b) => b.p90 - a.p90)
    .slice(0, top);
  out.push(`Requests: ${reqs.length} (slowest first, by the time 9 in 10 finish within)`);
  if (rows.length) {
    const w = Math.min(60, Math.max(...rows.map((r) => r.name.length)));
    out.push(
      `  ${pad('request', w)}  ${lpad('count', 6)}  ${lpad('median', 8)}  ${lpad('9 in 10', 8)}  ${lpad('slowest', 8)}`,
    );
    for (const r of rows)
      out.push(
        `  ${pad(r.name, w)}  ${lpad(String(r.count), 6)}  ${lpad(ms(r.p50), 8)}  ${lpad(ms(r.p90), 8)}  ${lpad(ms(r.max), 8)}`,
      );
  }
  out.push('');

  const freezes = list.filter((e) => e.what === 'freeze');
  const frozen = freezes.map((e) => n(e.fields.ms)).filter(Number.isFinite);
  const duringBuilds = freezes.filter((e) => n(e.fields.builds) > 0).length;
  out.push(
    freezes.length
      ? `Freezes (the server answered nobody): ${freezes.length}, ${ms(frozen.reduce((a, b) => a + b, 0))} in all, longest ${ms(Math.max(...frozen))}; ${duringBuilds} of them while a build was running`
      : 'Freezes (the server answered nobody): none',
  );
  for (const e of [...freezes].sort((a, b) => n(b.fields.ms) - n(a.fields.ms)).slice(0, 5))
    out.push(
      `  ${e.time.toISOString()}  ${ms(n(e.fields.ms))}  builds running: ${e.fields.builds ?? '?'}`,
    );
  out.push('');

  const health = list.filter((e) => e.what === 'health');
  if (health.length) {
    const col = (k: string) => health.map((e) => n(e.fields[k])).filter(Number.isFinite);
    const cpu = col('cpu');
    const mem = col('mem_used');
    const total = n(health.at(-1)!.fields.mem_total);
    const load = col('load');
    out.push(
      `Server (${health.length} health lines): app CPU median ${Math.round(quantile(cpu, 0.5))}%, highest ${Math.max(...cpu)}% (100% = one core of ${health.at(-1)!.fields.cores ?? '?'}); load highest ${Math.max(...load).toFixed(2)}; memory used highest ${Math.max(...mem)} of ${total} MB`,
    );
  }

  // The database opens when the server starts (`apps/web/src/db/warm.ts`), before any kid taps.
  const opens = list
    .filter((e) => e.what === 'db-open')
    .map((e) => n(e.fields.ms))
    .filter(Number.isFinite);
  if (opens.length)
    out.push(
      `Server starts: ${opens.length}; the database opened in ${ms(quantile(opens, 0.5))} (median), slowest ${ms(Math.max(...opens))}, before the first request`,
    );
  return out.join('\n');
}
