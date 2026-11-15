import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadLooksRuns, looksImage, meanLooks } from './looks';

const entry = (id: string, score: number | null) => ({
  id,
  idea: 'an idea',
  outcome: score === null ? 'fail' : 'pass',
  score,
  notes: [],
  characters: '1 of 2',
  scenery: 0,
  theme: null,
  attempts: 1,
  costUsd: 0.5,
});

describe('looks gallery', () => {
  const dir = mkdtempSync(join(tmpdir(), 'looks-web-'));
  for (const [folder, scores] of [
    ['2026-11-15', [6, 8, null]],
    ['2026-11-20', [9]],
  ] as const) {
    mkdirSync(join(dir, folder));
    writeFileSync(
      join(dir, folder, 'results.json'),
      JSON.stringify({
        date: folder,
        model: 'm',
        entries: scores.map((s, i) => entry(`g${i}`, s)),
      }),
    );
  }
  writeFileSync(join(dir, '2026-11-15', 'g0.jpg'), 'x');
  mkdirSync(join(dir, 'notes'));

  it('reads runs newest first, with their mean score', () => {
    const runs = loadLooksRuns(dir);
    expect(runs.map((r) => r.folder)).toEqual(['2026-11-20', '2026-11-15']);
    expect(meanLooks(runs[1]!)).toBe(7);
    expect(loadLooksRuns(join(dir, 'missing'))).toEqual([]);
  });

  it('serves only pictures inside a run folder', () => {
    expect(looksImage('2026-11-15', 'g0.jpg', dir)).toBe(join(dir, '2026-11-15', 'g0.jpg'));
    expect(looksImage('2026-11-15', 'missing.jpg', dir)).toBeNull();
    expect(looksImage('..', 'g0.jpg', dir)).toBeNull();
    expect(looksImage('2026-11-15-backdrops', 'g0.jpg', dir)).toBeNull(); // a valid name, no file
    expect(looksImage('2026-11-15-../x', 'g0.jpg', dir)).toBeNull();
    expect(looksImage('2026-11-15', '../results.json', dir)).toBeNull();
    expect(looksImage('2026-11-15', 'results.json', dir)).toBeNull();
  });
});
