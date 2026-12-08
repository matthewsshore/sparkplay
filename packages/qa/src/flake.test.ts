import { describe, expect, it } from 'vitest';
import { checkKey, flakeMarkdown, flakyChecks, tallyRuns } from './flake.js';
import type { QaFailure, QaReport } from './report.js';

function report(pass: boolean, failures: QaFailure[], ms = 1000): QaReport {
  return {
    gameId: 'fox',
    version: 1,
    pass,
    failures,
    metrics: { fps: 60, bundleKb: 100, durationMs: ms },
    layers: [
      { layer: 'smoke', ran: true, pass: true, durationMs: 1 },
      { layer: 'play', ran: true, pass, durationMs: 1 },
    ],
  };
}
const fail = (message: string, severity: QaFailure['severity'] = 'major'): QaFailure => ({
  layer: 'play',
  severity,
  message,
  suspectedArea: 'scripts.ts',
});

describe('QA flakiness', () => {
  it('treats messages that differ only in numbers as one check', () => {
    expect(checkKey('play', 'major', 'score was 3 after 2.5 s')).toBe(
      checkKey('play', 'major', 'score was 14 after 12.25 s'),
    );
    expect(checkKey('play', 'major', 'a')).not.toBe(checkKey('play', 'minor', 'a'));
  });

  it('finds a verdict and a check that change between runs', () => {
    const game = tallyRuns([
      report(false, [fail('bot stuck at x=310'), fail('slow', 'minor')], 1000),
      report(true, [fail('slow', 'minor')], 3000),
      report(false, [fail('bot stuck at x=322'), fail('slow', 'minor')], 2000),
    ]);
    expect(game).toMatchObject({ runs: 3, passedRuns: 1, flaky: true, meanDurationMs: 2000 });
    expect(game.layers).toContainEqual({ layer: 'play', ran: 3, passed: 1 });
    expect(flakyChecks(game).map((c) => [c.example, c.failedRuns, c.gating])).toEqual([
      ['bot stuck at x=310', 2, true],
    ]);
    const md = flakeMarkdown([game], { date: '2026-12-08', commit: 'abc', scenarios: 'frozen' });
    expect(md).toContain('| fox | 1/3 | **flaky** | 1 | 0 | 2 s |');
    expect(md).toContain('2/3 (flaky, play, major): bot stuck at x=310');
  });

  it('calls a game that fails the same way every run steady, not flaky', () => {
    const game = tallyRuns([report(false, [fail('no win')]), report(false, [fail('no win')])]);
    expect(game.flaky).toBe(false);
    expect(flakyChecks(game)).toEqual([]);
  });
});
