/**
 * The speed part of the kid-test report, from the `tap` and `page-load` events the kids' browsers
 * sent (`components/speed-meter.tsx`): how long taps and pages took on real devices and networks.
 */

/** A tap slower than this feels like nothing happened, so kids tap again. */
export const SLOW_TAP_MS = 1000;

interface SpeedEvent {
  kind: string;
  data: Record<string, unknown>;
}

const ms = (n: number | undefined) =>
  n === undefined ? '-' : n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${Math.round(n)} ms`;

function quantile(xs: number[], q: number): number | undefined {
  if (xs.length === 0) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))];
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/** One summary line, then (when there are taps) a `## Speed` section: the slowest kinds of tap. */
export function speedReport(events: SpeedEvent[]): { summary: string; section: string[] } {
  const taps = events.flatMap((e) => {
    const t = e.kind === 'tap' ? num(e.data.ms) : undefined;
    return t === undefined
      ? []
      : [{ ms: t, what: typeof e.data.what === 'string' ? e.data.what : 'form' }];
  });
  const loads = events.flatMap((e) => {
    const ready = e.kind === 'page-load' ? num(e.data.ready) : undefined;
    return ready === undefined ? [] : [{ ready, ttfb: num(e.data.ttfb) ?? 0 }];
  });
  if (taps.length === 0 && loads.length === 0)
    return { summary: "- Speed on the kids' devices: no reports yet", section: [] };
  const all = taps.map((t) => t.ms);
  const slow = all.filter((t) => t >= SLOW_TAP_MS).length;
  const summary = `- Speed on the kids' devices: taps ${taps.length ? `median ${ms(quantile(all, 0.5))}, 9 in 10 within ${ms(quantile(all, 0.9))}, slowest ${ms(Math.max(...all))}, ${slow} of ${taps.length} over ${ms(SLOW_TAP_MS)}` : 'none'}; pages opened ${
    loads.length
      ? `median ${ms(
          quantile(
            loads.map((l) => l.ready),
            0.5,
          ),
        )} to ready (first byte ${ms(
          quantile(
            loads.map((l) => l.ttfb),
            0.5,
          ),
        )})`
      : 'none'
  }`;
  if (taps.length === 0) return { summary, section: [] };

  const byWhat = new Map<string, number[]>();
  for (const t of taps) byWhat.set(t.what, [...(byWhat.get(t.what) ?? []), t.ms]);
  const rows = [...byWhat]
    .map(([what, xs]) => ({ what, n: xs.length, median: quantile(xs, 0.5)!, max: Math.max(...xs) }))
    .sort((a, b) => b.median - a.median)
    .slice(0, 12);
  return {
    summary,
    section: [
      '## Speed',
      '',
      "Each tap, until the screen changed, on the kid's device (network included). Slowest first.",
      '',
      '| Tap | Taps | Median | Slowest |',
      '| --- | ---: | ---: | ---: |',
      ...rows.map((r) => `| ${r.what} | ${r.n} | ${ms(r.median)} | ${ms(r.max)} |`),
      '',
    ],
  };
}
