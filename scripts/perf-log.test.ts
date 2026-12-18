import { describe, expect, it } from 'vitest';
import { parsePerfLine, summarizePerf, type PerfEntry } from './lib/perf-log.ts';

const lines = [
  '[builds] using the fake builder',
  '[perf] 2026-12-02T10:00:00.000Z req method=POST route=/games/:id action=guidedAction status=303 ms=40',
  '[perf] 2026-12-02T10:00:01.000Z req method=POST route=/games/:id action=guidedAction status=303 ms=3400',
  '[perf] 2026-12-02T10:00:02.000Z req method=GET route=/games/:id status=200 ms=30',
  '[perf] 2026-12-02T10:00:01.000Z freeze ms=3300 builds=1',
  '[perf] 2026-12-02T10:01:00.000Z health cpu=180 cores=2 load=2.40 mem_used=3600 mem_total=3900 rss=900 loop_p99=40 loop_max=3300 reqs=3 builds=1',
  '[perf] 2026-12-02T09:59:00.000Z db-open ms=1800',
];

describe('pnpm perf', () => {
  it('reads [perf] lines and skips the rest', () => {
    const entries = lines.map(parsePerfLine);
    expect(entries[0]).toBeUndefined();
    expect(entries[1]).toMatchObject({ what: 'req', fields: { action: 'guidedAction', ms: '40' } });
  });

  it('sums up requests, freezes and the server', () => {
    const entries = lines.map(parsePerfLine).filter((e): e is PerfEntry => e !== undefined);
    const text = summarizePerf(entries);
    expect(text).toContain('Requests: 3');
    // The slow action leads, by the time 9 in 10 finish within.
    expect(text.split('\n')[4]).toContain('POST /games/:id guidedAction');
    expect(text).toContain('3.4 s');
    expect(text).toContain('Freezes (the server answered nobody): 1, 3.3 s in all');
    expect(text).toContain('1 of them while a build was running');
    expect(text).toContain('highest 180%');
    expect(text).toContain('3600 of 3900 MB');
    expect(text).toContain('Server starts: 1; the database opened in 1.8 s');
    expect(summarizePerf(entries, { since: new Date('2027-01-01') })).toContain('No [perf] lines');
  });
});
