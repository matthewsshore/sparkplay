import { describe, expect, it } from 'vitest';
import { PlayReporter, type PlayEvent, type PlayState } from './play-report.js';

type Step = PlayState & { status: string };
const step = (over: Partial<Step> = {}): Step => ({
  status: 'playing',
  loseReason: null,
  score: 0,
  time: 0,
  sceneIndex: 0,
  ...over,
});
const run = (levels: number, steps: [Step, number][]) => {
  const events: PlayEvent[] = [];
  const reporter = new PlayReporter(levels, (e) => events.push(e));
  for (const [s, generation] of steps) reporter.update(s.status, generation, () => s);
  return events;
};

describe('play report', () => {
  it('reports a start, then one end per run', () => {
    const events = run(3, [
      [step(), 0],
      [step({ score: 4, time: 12.34 }), 0],
      [step({ status: 'lost', loseReason: 'out-of-lives', score: 5, time: 20, sceneIndex: 1 }), 0],
      [step({ status: 'lost', loseReason: 'out-of-lives', score: 5, time: 21 }), 0],
    ]);
    expect(events).toEqual([
      { event: 'start', score: 0, seconds: 0, level: 1, levels: 3 },
      {
        event: 'end',
        result: 'lost',
        reason: 'out-of-lives',
        score: 5,
        seconds: 20,
        level: 2,
        levels: 3,
      },
    ]);
  });

  it('starts again on Play again, and reports wins and sneak-peek ends', () => {
    const events = run(1, [
      [step(), 0],
      [step({ status: 'won', score: 9 }), 0],
      [step(), 1],
      [step({ status: 'peek-over' }), 1],
    ]);
    expect(events.map((e) => `${e.event}:${e.result ?? ''}`)).toEqual([
      'start:',
      'end:won',
      'start:',
      'end:peek-over',
    ]);
  });
});
