import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  deliveredCover,
  deliveredLooks,
  deliveredScores,
  type Idea,
  type IdeaResult,
} from './bench.js';
import type { BuildResult } from './build-loop.js';
import {
  loadLooksIdeas,
  looksEntry,
  looksMarkdown,
  looksRuns,
  meanScore,
  type LooksRun,
} from './looks-bench.js';

const facts = {
  characters: { total: 4, withModel: 3 },
  scenery: 2,
  theme: null,
  view: '3d' as const,
};
const looks = (score: number) => ({ score, notes: [`note ${score}`], facts });
const idea: Idea = {
  id: 'fox-flag',
  text: 'a fox that jumps',
  age: 7,
  genre: 'platformer',
  detail: 'detailed',
  expect: 'build',
};

describe('looks benchmark', () => {
  it('has 15 kid ideas across walk-around, jumping, running and flying games', () => {
    const ideas = loadLooksIdeas();
    expect(ideas).toHaveLength(15);
    expect(new Set(ideas.map((i) => i.genre))).toEqual(
      new Set(['top-down', 'platformer', 'auto-runner', 'flying']),
    );
    expect(ideas.every((i) => i.expect === 'build')).toBe(true);
  });

  it("scores the game kids get: a rejected looks attempt doesn't count", () => {
    const attempt = (score: number, extra: object = {}) => ({
      qa: { pass: true, looks: looks(score) },
      ...extra,
    });
    const kept = {
      attempts: [attempt(5), attempt(4, { keptEarlier: true })],
    } as unknown as BuildResult;
    expect(deliveredLooks(kept)?.score).toBe(5);
    const improved = { attempts: [attempt(5), attempt(7)] } as unknown as BuildResult;
    expect(deliveredLooks(improved)?.score).toBe(7);
    // For reports: the looks before and after the looks attempt, and the picture match.
    expect(deliveredScores(kept)).toEqual({ looks: 5 });
    const tried = {
      attempts: [
        { request: 'build', ...attempt(5) },
        {
          request: 'improve-looks',
          ...attempt(7),
          qa: {
            pass: true,
            looks: looks(7),
            pictureMatch: { overall: 6, why: 'Same hills.' },
          },
        },
      ],
    } as unknown as BuildResult;
    expect(deliveredScores(tried)).toEqual({
      looks: 7,
      looksBefore: 5,
      pictureMatch: 6,
      pictureMatchWhy: 'Same hills.',
    });

    const dir = mkdtempSync(join(tmpdir(), 'looks-bench-'));
    mkdirSync(join(dir, 'attempt-1', 'checkpoints'), { recursive: true });
    writeFileSync(join(dir, 'attempt-1', 'checkpoints', 'playing.png'), 'x');
    mkdirSync(join(dir, 'attempt-2', 'checkpoints-rejected'), { recursive: true });
    expect(deliveredCover(dir)).toBe(join(dir, 'attempt-1', 'checkpoints', 'playing.png'));
    expect(deliveredCover(join(dir, 'nope'))).toBeUndefined();
    // With the delivered attempt, a stale newer attempt from an earlier build is ignored.
    mkdirSync(join(dir, 'attempt-4', 'checkpoints'), { recursive: true });
    writeFileSync(join(dir, 'attempt-4', 'checkpoints', 'playing.png'), 'old');
    expect(deliveredCover(dir, 1)).toBe(join(dir, 'attempt-1', 'checkpoints', 'playing.png'));
  });

  it('writes a gallery, best first, compared with the last run', () => {
    const result = (id: string, score: number | null, outcome: IdeaResult['outcome'] = 'pass') =>
      ({
        id,
        expect: 'build',
        outcome,
        title: id.toUpperCase(),
        draftCostUsd: 0.01,
        costUsd: 0.5,
        durationMs: 1,
        ...(score !== null && {
          launch: { ok: true, attempts: 2, durationMs: 1, costUsd: 0.49, looks: looks(score) },
        }),
      }) as IdeaResult;
    const run: LooksRun = {
      date: '2026-11-15',
      model: 'm',
      entries: [
        { ...looksEntry(idea, result('low', 4)), image: 'low.jpg' },
        { ...looksEntry(idea, result('high', 8)), match: 5, matchWhy: 'Same trees, flat land.' },
        looksEntry(idea, result('broken', null, 'fail')),
      ],
    };
    expect(run.entries[0]).toMatchObject({
      score: 4,
      characters: '3 of 4',
      scenery: 2,
      attempts: 2,
    });
    expect(meanScore(run)).toBe(6);
    const md = looksMarkdown(run, '2026-11-15', {
      ...run,
      date: '2026-11-01',
      entries: [run.entries[0]!],
    });
    expect(md).toContain('Mean looks score: 6.0');
    // Compared on the same games only: the earlier run had just "low".
    expect(md).toContain('The same 1 games: 4.0 now, 4.0 on 2026-11-01');
    expect(md).toContain('LOW: 4 → 4');
    expect(md).toContain('<img src="looks/2026-11-15/low.jpg"');
    expect(md.indexOf('**HIGH**')).toBeLessThan(md.indexOf('**LOW**'));
    expect(md).toContain('| fail |');
    expect(md).toContain('Cost: $1.50');
    // Games set in a world with a picture show how close they are to it.
    expect(md).toContain('Picture match (games set in a world with a picture): 5.0 over 1');
    expect(md).toContain('**5**/10<br>Same trees, flat land.');
  });

  it('finds earlier runs, oldest first', () => {
    const dir = mkdtempSync(join(tmpdir(), 'looks-runs-'));
    for (const d of ['2026-11-20', '2026-11-15']) {
      mkdirSync(join(dir, d));
      writeFileSync(
        join(dir, d, 'results.json'),
        JSON.stringify({ date: d, model: 'm', entries: [] }),
      );
    }
    mkdirSync(join(dir, 'other'));
    expect(looksRuns(dir).map((r) => r.date)).toEqual(['2026-11-15', '2026-11-20']);
  });
});
