import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Layer } from './layers/layer.js';
import { runQa } from './run.js';

const repo = join(import.meta.dirname, '..', '..', '..');
const tmp = mkdtempSync(join(tmpdir(), 'spark-qa-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** A copy of a reference game to break. */
function copyGame(name: string): string {
  const dir = join(tmp, `${name}-${Math.round(Math.random() * 1e9)}`);
  cpSync(join(repo, 'games', 'reference', name), dir, {
    recursive: true,
    filter: (p) => !p.includes('node_modules') && !p.includes('dist'),
  });
  return dir;
}

const layer = (name: Layer['name'], severity?: 'blocker' | 'major' | 'minor'): Layer => ({
  name,
  run: () =>
    Promise.resolve({
      failures: severity
        ? [{ layer: name, severity, message: `${name} failed`, suspectedArea: 'x' }]
        : [],
    }),
});

describe('runQa', () => {
  it('passes a valid game and reports every layer', async () => {
    const report = await runQa({
      gameDir: copyGame('blank'),
      layers: [layer('static'), layer('smoke')],
      workDir: join(tmp, 'w1'),
    });
    expect(report).toMatchObject({ version: 1, pass: true, failures: [] });
    expect(report.gameId).toMatch(/^blank-/);
    expect(report.layers.map((l) => [l.layer, l.ran, l.pass])).toEqual([
      ['static', true, true],
      ['smoke', true, true],
    ]);
    expect(report.metrics).toEqual({
      fps: 0,
      bundleKb: 0,
      durationMs: expect.any(Number) as number,
    });
  });

  it('fails on blockers and majors, not minors, and skips layers after a blocker', async () => {
    const minor = await runQa({
      gameDir: copyGame('blank'),
      layers: [layer('static', 'minor')],
      workDir: join(tmp, 'w2'),
    });
    expect(minor.pass).toBe(true);
    const blocked = await runQa({
      gameDir: copyGame('blank'),
      layers: [layer('static', 'blocker'), layer('smoke')],
      workDir: join(tmp, 'w3'),
    });
    expect(blocked.pass).toBe(false);
    expect(blocked.layers[1]).toMatchObject({
      layer: 'smoke',
      ran: false,
      note: 'skipped after a blocker',
    });
  });

  it('reports an invalid manifest as blockers with the readable errors', async () => {
    const dir = copyGame('blank');
    writeFileSync(
      join(dir, 'src', 'manifest.json'),
      JSON.stringify({ manifestVersion: 1, title: 'X' }),
    );
    const report = await runQa({
      gameDir: dir,
      layers: [layer('static')],
      workDir: join(tmp, 'w4'),
    });
    expect(report.pass).toBe(false);
    expect(report.failures[0]).toMatchObject({ layer: 'static', severity: 'blocker' });
    expect(report.failures.map((f) => f.message).join('\n')).toMatch(
      /Invalid manifest: assets: Missing required value/,
    );
  });

  it('turns a crashing layer into a blocker instead of crashing QA', async () => {
    const crash: Layer = { name: 'smoke', run: () => Promise.reject(new Error('browser died')) };
    const report = await runQa({
      gameDir: copyGame('blank'),
      layers: [crash],
      workDir: join(tmp, 'w5'),
    });
    expect(report.failures[0]).toMatchObject({
      severity: 'blocker',
      message: 'QA layer crashed: browser died',
    });
  });

  describe('layers alongside each other', () => {
    /** A layer that logs when it starts and ends, taking `ms`. */
    const timedLog =
      (log: string[]) =>
      (
        name: Layer['name'],
        ms: number,
        extra: Partial<Layer> = {},
        severity?: 'blocker',
      ): Layer => ({
        name,
        ...extra,
        run: async () => {
          log.push(`${name} start`);
          await new Promise((done) => setTimeout(done, ms));
          log.push(`${name} end`);
          return {
            failures: severity
              ? [{ layer: name, severity, message: `${name} failed`, suspectedArea: 'x' }]
              : [],
          };
        },
      });

    it('starts a layer once the layers it waits for are done, and reports in order', async () => {
      const log: string[] = [];
      const make = timedLog(log);
      const report = await runQa({
        gameDir: copyGame('blank'),
        layers: [
          make('static', 10),
          make('smoke', 10, { after: ['static'] }),
          make('play', 60, { after: ['smoke'] }),
          make('fairness', 10, { after: ['play'] }),
          make('spec-match', 10, { after: ['smoke'] }),
        ],
        workDir: join(tmp, 'w6'),
      });
      expect(log.indexOf('spec-match start')).toBeLessThan(log.indexOf('play end'));
      expect(log.indexOf('fairness start')).toBeGreaterThan(log.indexOf('play end'));
      expect(report.layers.map((l) => l.layer)).toEqual([
        'static',
        'smoke',
        'play',
        'fairness',
        'spec-match',
      ]);
      expect(report.pass).toBe(true);
    });

    it('reports a layer after a blocker as skipped, even one that already ran', async () => {
      const log: string[] = [];
      const make = timedLog(log);
      const report = await runQa({
        gameDir: copyGame('blank'),
        layers: [
          make('smoke', 10),
          make('play', 60, { after: ['smoke'] }, 'blocker'),
          make('fairness', 10, { after: ['play'] }),
          make('spec-match', 10, { after: ['smoke'] }),
        ],
        workDir: join(tmp, 'w7'),
      });
      expect(log).toContain('spec-match end');
      expect(log).not.toContain('fairness start');
      expect(report.failures.map((f) => f.layer)).toEqual(['play']);
      expect(report.layers.map((l) => [l.layer, l.ran])).toEqual([
        ['smoke', true],
        ['play', true],
        ['fairness', false],
        ['spec-match', false],
      ]);
    });

    it('runs a background part after the timed layers, and takes its result', async () => {
      const log: string[] = [];
      const make = timedLog(log);
      const first: Layer = {
        name: 'static',
        run: () =>
          Promise.resolve({
            failures: [],
            note: 'first',
            later: async () => {
              log.push('later start');
              await new Promise((done) => setTimeout(done, 10));
              return {
                failures: [
                  { layer: 'static', severity: 'blocker', message: 'late', suspectedArea: 'x' },
                ],
                note: 'whole',
              };
            },
          }),
      };
      const report = await runQa({
        gameDir: copyGame('blank'),
        layers: [first, make('smoke', 30, { timed: true }), make('play', 60, { after: ['smoke'] })],
        workDir: join(tmp, 'w8'),
      });
      expect(log.indexOf('later start')).toBeGreaterThan(log.indexOf('smoke end'));
      expect(report.layers[0]).toMatchObject({ layer: 'static', pass: false, note: 'whole' });
      expect(report.failures.map((f) => f.message)).toEqual(['late']);
      // A blocker found in the background still skips what came after it.
      expect(report.layers.slice(1).map((l) => l.ran)).toEqual([false, false]);
    });

    it('turns a crashing background part into a blocker', async () => {
      const report = await runQa({
        gameDir: copyGame('blank'),
        layers: [
          {
            name: 'smoke',
            run: () =>
              Promise.resolve({
                failures: [],
                later: () => Promise.reject(new Error('webkit died')),
              }),
          },
        ],
        workDir: join(tmp, 'w9'),
      });
      expect(report.failures[0]).toMatchObject({
        severity: 'blocker',
        message: 'QA layer crashed: webkit died',
      });
    });
  });
});
