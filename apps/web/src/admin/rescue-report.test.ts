import { describe, expect, it } from 'vitest';
import { REPLACED_BY_KID } from '@/builds/builder';
import { rescueNumbers, rescueReport, type RescueBuild } from './rescue-report';

const build = (b: Partial<RescueBuild> & Pick<RescueBuild, 'gameId'>): RescueBuild => ({
  kind: 'launch',
  status: 'passed',
  rescue: null,
  background: false,
  attempts: 1,
  costUsd: 1,
  error: null,
  ...b,
});
const simpler = (note: string, failedWith: string[]) => ({
  how: 'simpler' as const,
  note,
  failedWith,
});

const rows: RescueBuild[] = [
  // Two launches passed with the full idea; a sneak peek and an edit don't count.
  build({ gameId: 'a', costUsd: 0.8 }),
  build({ gameId: 'b', costUsd: 1.2 }),
  build({ gameId: 'a', kind: 'sneak-peek' }),
  build({ gameId: 'a', kind: 'edit' }),
  // Rescued as a simpler version; the background build finished the full game.
  build({
    gameId: 'c',
    costUsd: 3,
    attempts: 5,
    rescue: simpler('Maya, the boss jumps less now', ['The boss can never be beaten.', 'Too hard']),
  }),
  build({ gameId: 'c', kind: 'edit', background: true, attempts: 2, costUsd: 1.5 }),
  // Rescued as a simpler version; the background build failed.
  build({
    gameId: 'd',
    costUsd: 2.5,
    rescue: simpler('Fewer enemies', ['The boss can never be beaten.']),
  }),
  build({ gameId: 'd', kind: 'edit', background: true, status: 'failed', attempts: 3, costUsd: 2 }),
  // Rescued by the template; the kid's change replaced the background build before it ran.
  build({
    gameId: 'e',
    costUsd: 4,
    rescue: { how: 'template', note: 'Your hero in a classic run', failedWith: ['Crashed'] },
  }),
  build({
    gameId: 'e',
    kind: 'edit',
    background: true,
    status: 'failed',
    attempts: 0,
    costUsd: 0,
    error: REPLACED_BY_KID,
  }),
  // Rescued, but no background build (the caps); one launch failed anyway; one still running.
  build({ gameId: 'f', rescue: simpler('Shorter levels', []) }),
  build({ gameId: 'g', status: 'failed', costUsd: 5 }),
  build({ gameId: 'h', status: 'running' }),
];

describe('the rescue in the kid-test report', () => {
  it('counts launches by what saved them, and what the background builds did', () => {
    const n = rescueNumbers(rows);
    expect(n).toMatchObject({
      launches: 7,
      fullIdea: 2,
      simpler: 3,
      template: 1,
      failed: 1,
      rescuedWithBackground: 3,
      background: {
        started: 3,
        finished: 1,
        failed: 1,
        replaced: 1,
        waiting: 0,
        costUsd: 3.5,
        attempts: 5,
      },
    });
    expect(n.failedWith[0]).toEqual({ message: 'The boss can never be beaten.', count: 2 });
  });

  it('writes the summary line and the section, with names removed', () => {
    const { summary, section } = rescueReport(
      rows,
      (id) => `"Game ${id}"`,
      (t) => t.replace(/Maya/g, 'Kid 1'),
    );
    expect(summary).toBe(
      '- Rescue: 4 of 7 launches needed it (3 simpler, 1 template), 1 failed anyway; background builds finished the full game 1 of 2 times for $3.50',
    );
    const text = section.join('\n');
    expect(text).not.toMatch(/Maya/);
    expect(text).toContain('| Full idea, no rescue | 2 | 29% | $1.20 |');
    expect(text).toContain('| Rescued: simpler | 3 | 43% | $2.50 |');
    expect(text).toContain('| Rescued: template | 1 | 14% | $4.00 |');
    expect(text).toContain('| Failed anyway | 1 | 14% | $5.00 |');
    expect(text).toContain(
      "**Background builds of the full idea:** 3 started (3 of 4 rescued launches here got one); 1 finished the full game, 1 kept the simpler version, 1 replaced by the kid's own change, 0 still going. Cost $3.50 ($3.50 per full game), 2.5 attempts on average.",
    );
    expect(text).toContain(
      '| "Game c" | simpler | Kid 1, the boss jumps less now | full game, 2 attempts, $1.50 |',
    );
    expect(text).toContain(
      '| "Game d" | simpler | Fewer enemies | kept the simpler version, 3 attempts, $2.00 |',
    );
    expect(text).toContain(
      '| "Game e" | template | Your hero in a classic run | replaced by the kid\'s change |',
    );
    expect(text).toContain(
      '| "Game f" | simpler | Shorter levels | none (caps, or started before this report) |',
    );
    expect(text).toContain('- 2x The boss can never be beaten.');
  });

  it('says so when no launch has finished', () => {
    expect(rescueReport([build({ gameId: 'a', kind: 'sneak-peek' })], () => '')).toEqual({
      summary: '- Rescue: no launches finished yet',
      section: [],
    });
  });
});
