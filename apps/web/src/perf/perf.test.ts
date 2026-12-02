import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseActivity } from '@/activity/activity';
import { routeOf } from './route';
import {
  actionNames,
  FREEZE_MS,
  isQuiet,
  perfLine,
  setPerfGauge,
  startPerfLogging,
} from './server';
import { speedReport, SLOW_TAP_MS } from './speed';
import { tapName } from './tap';

describe('speed routes', () => {
  it('drops the query (it can hold kid words) and groups ids', () => {
    expect(routeOf('/games/0f8fad5b-d9cb-469f-a165-70867728950e?say=my%20name%20is%20Sam')).toBe(
      '/games/:id',
    );
    expect(routeOf('/parent/kids/12?x=1')).toBe('/parent/kids/:id');
    expect(routeOf('/')).toBe('/');
    expect(routeOf('?a=b')).toBe('/');
    expect(routeOf('/_next/static/chunks/0q-bhaj_9i_77.js')).toBe(
      '/_next/static/chunks/0q-bhaj_9i_77.js',
    );
  });
});

describe('server speed lines', () => {
  it('writes one time-stamped key=value line, without spaces in values', () => {
    expect(
      perfLine('req', { method: 'POST', route: '/a b', action: undefined, ms: 4 }, new Date(0)),
    ).toBe('[perf] 1970-01-01T00:00:00.000Z req method=POST route=/a_b ms=4');
  });

  it('only logs files and polling when slow', () => {
    expect(isQuiet('/_next/static/chunks/a.js', 'GET')).toBe(true);
    expect(isQuiet('/cards/cat.png', 'GET')).toBe(true);
    expect(isQuiet('/api/builds/:id', 'GET')).toBe(true);
    expect(isQuiet('/games/:id', 'GET')).toBe(false);
    expect(isQuiet('/games/:id', 'POST')).toBe(false);
  });

  it("names server actions from the build's manifest", () => {
    const app = mkdtempSync(join(tmpdir(), 'perf-'));
    mkdirSync(join(app, '.next', 'server'), { recursive: true });
    writeFileSync(
      join(app, '.next', 'server', 'server-reference-manifest.json'),
      JSON.stringify({ node: { abc123def456: { exportedName: 'guidedAction' } } }),
    );
    const name = actionNames(app);
    expect(name('abc123def456')).toBe('guidedAction');
    // Unknown ids keep a short prefix so they can still be told apart.
    expect(name('ffffffff00000000')).toBe('ffffffff');
  });

  it('logs each request with its action and status, and logs a freeze', async () => {
    const app = mkdtempSync(join(tmpdir(), 'perf-'));
    const lines: string[] = [];
    setPerfGauge('builds', () => 1);
    const stop = startPerfLogging({ appDir: app, log: (l) => lines.push(l) });
    const server = createServer((_req, res) => {
      res.statusCode = 303;
      res.end();
    });
    await new Promise<void>((r) => server.listen(0, r));
    const { port } = server.address() as AddressInfo;
    await new Promise<void>((resolve, reject) => {
      const req = request(
        {
          port,
          method: 'POST',
          path: '/games/0f8fad5b-d9cb-469f-a165-70867728950e?say=hello',
          headers: { 'next-action': '1234567890abcdef' },
        },
        (res) => {
          res.resume();
          res.on('end', resolve);
        },
      );
      req.on('error', reject);
      req.end();
    });
    // Block the thread like QA's static check does, then let the timer see it.
    const until = performance.now() + FREEZE_MS + 150;
    while (performance.now() < until) {
      // busy
    }
    await new Promise((r) => setTimeout(r, 120));
    stop();
    server.close();
    const req = lines.find((l) => l.includes(' req '));
    expect(req).toMatch(/method=POST route=\/games\/:id action=12345678 status=303 ms=\d+/);
    expect(req).not.toContain('hello');
    expect(lines.find((l) => l.includes(' freeze '))).toMatch(/freeze ms=\d+ builds=1/);
  });
});

describe('taps from the browser', () => {
  it("names a tap by the form's fixed fields, never the kid's words", () => {
    const fields = [
      { name: 'gameId', value: 'x', type: 'hidden' },
      { name: 'action', value: 'tap', type: 'hidden' },
      { name: 'step', value: 'hero', type: 'hidden' },
      { name: 'card', value: 'chick', type: 'hidden' },
      { name: 'text', value: 'my name is Sam', type: 'text' },
    ];
    expect(tapName(fields)).toBe('tap:hero:chick');
    expect(tapName([{ name: 'text', value: 'Sam', type: 'hidden' }], null, 'idea')).toBe('idea');
    expect(tapName([{ name: 'step', value: 'a b<script>', type: 'text' }])).toBe('form');
    expect(
      tapName([{ name: 'action', value: 'count', type: 'hidden' }], { name: 'count', value: '10' }),
    ).toBe('count:10');
  });

  it('accepts tap and page-load events', () => {
    expect(parseActivity({ kind: 'tap', data: { ms: 80, what: 'tap:hero:chick' } })?.kind).toBe(
      'tap',
    );
    expect(parseActivity({ kind: 'page-load', data: { ready: 300 } })?.kind).toBe('page-load');
  });

  it('sums up taps and pages for the kid-test report', () => {
    const tap = (ms: number, what: string) => ({ kind: 'tap', data: { ms, what } });
    const { summary, section } = speedReport([
      tap(100, 'tap:hero:chick'),
      tap(300, 'tap:hero:chick'),
      tap(SLOW_TAP_MS + 500, 'idea'),
      { kind: 'page-load', data: { ready: 900, ttfb: 200 } },
      { kind: 'play-end', data: {} },
    ]);
    expect(summary).toContain('taps median 300 ms');
    expect(summary).toContain('1 of 3 over 1.0 s');
    expect(summary).toContain('median 900 ms to ready (first byte 200 ms)');
    expect(section[0]).toBe('## Speed');
    // Slowest kind of tap first.
    expect(section.findIndex((l) => l.startsWith('| idea'))).toBeLessThan(
      section.findIndex((l) => l.startsWith('| tap:hero:chick')),
    );
    expect(speedReport([]).summary).toContain('no reports yet');
  });
});
