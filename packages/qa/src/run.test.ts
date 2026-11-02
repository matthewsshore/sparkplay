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
});
