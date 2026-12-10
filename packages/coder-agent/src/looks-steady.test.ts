import { describe, expect, it } from 'vitest';
import { steadiness, steadyMarkdown } from './looks-steady.js';

describe('looks judge steadiness', () => {
  const games = [
    { id: 'a', title: 'Steady', first: 5, again: [5, 5, 6] },
    { id: 'b', title: 'Jumpy', first: 7, again: [5, 6, 7] },
  ];

  it('measures how far each game’s scores spread', () => {
    expect(steadiness(games)).toEqual({
      meanSpread: 1.5,
      moved: 1,
      maxSpread: 2,
      firstMean: 6,
      againMean: (5 + 5 + 6 + 5 + 6 + 7) / 6,
    });
    expect(steadiness([])).toMatchObject({ meanSpread: 0, moved: 0, maxSpread: 0 });
  });

  it('writes a table per game', () => {
    const md = steadyMarkdown(games, { from: 'benchmark/looks/x', times: 3, date: '2026-12-10' });
    expect(md).toContain('| Jumpy | 7 | 5, 6, 7 | 2 |');
    expect(md).toContain('Games whose scores span 2 or more: **1**');
  });
});
