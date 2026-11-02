import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { MUTATIONS } from './mutations.js';
import { resultsMarkdown } from './run.js';
import { copyGame, removeCopies } from './workspace.js';

afterAll(removeCopies);

describe('mutations', () => {
  it('has at least 30, with unique ids, covering every layer', () => {
    expect(MUTATIONS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(MUTATIONS.map((m) => m.id)).size).toBe(MUTATIONS.length);
    expect(new Set(MUTATIONS.map((m) => m.expectedLayer))).toEqual(
      new Set(['static', 'smoke', 'play', 'fairness', 'spec-match']),
    );
  });

  it.each(MUTATIONS.map((m) => [m.id, m] as const))('%s changes the game', (_id, mutation) => {
    const dir = copyGame(mutation.game);
    const read = () =>
      ['src/manifest.json', 'src/main.ts', 'index.html', 'vite.config.ts', 'package.json']
        .map((f) => {
          try {
            return readFileSync(join(dir, f), 'utf8');
          } catch {
            return '';
          }
        })
        .join('\n') +
      (() => {
        try {
          return readFileSync(join(dir, 'src', 'scripts.ts'), 'utf8');
        } catch {
          return '';
        }
      })();
    const before = read();
    mutation.apply(dir);
    expect(read()).not.toBe(before);
  });

  it('writes a results page with the catch rate', () => {
    const md = resultsMarkdown(
      [
        {
          id: 'a',
          description: 'x',
          game: 'g',
          expectedLayer: 'static',
          caught: true,
          caughtBy: 'static',
          firstFailure: 'boom',
        },
        {
          id: 'b',
          description: 'y',
          game: 'g',
          expectedLayer: 'fairness',
          caught: false,
          caughtBy: null,
          firstFailure: null,
        },
      ],
      '2026-11-02',
    );
    expect(md).toContain('QA caught **1 of 2 (50%)**');
    expect(md).toContain('| fairness | 0 / 1 |');
    expect(md).toContain('**missed**');
  });
});
