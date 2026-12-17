import { describe, expect, it } from 'vitest';
import {
  errorType,
  PlaySignals,
  READ_EVERY,
  STALL_SECONDS,
  type PlaySignal,
  type SignalState,
} from './play-signals.js';

function setup() {
  const sent: PlaySignal[] = [];
  let clock = 0;
  const signals = new PlaySignals(
    (s) => sent.push(s),
    () => clock,
  );
  return {
    sent,
    signals,
    at: (ms: number) => {
      clock = ms;
    },
  };
}

const playing = (time: number, over: Partial<SignalState> = {}): SignalState => ({
  status: 'playing',
  score: 0,
  sceneIndex: 0,
  lives: 3,
  time,
  ...over,
});

/** Runs `seconds` of game steps (60 a second) from `from`. */
function run(
  signals: PlaySignals,
  from: number,
  seconds: number,
  opts: { pressing?: (t: number) => boolean; state?: (t: number) => Partial<SignalState> } = {},
  generation = 0,
) {
  for (let i = 0; i < seconds * 60; i++) {
    const t = from + i / 60;
    signals.step(opts.pressing?.(t) ?? false, generation, () => playing(t, opts.state?.(t)));
  }
}

describe('play signals', () => {
  it('reports the first frame once, from when the page opened', () => {
    const { sent, signals, at } = setup();
    at(1234.4);
    signals.frame();
    at(2000);
    signals.frame();
    expect(sent).toEqual([{ signal: 'first-frame', ms: 1234 }]);
    expect(signals.loaded).toBe(true);
  });

  it('an error before the first frame is a load failure, with its type only', () => {
    const { sent, signals, at } = setup();
    at(800);
    signals.error(errorType(new TypeError('secret detail'), 'script'));
    signals.error('window:Error');
    signals.frame();
    expect(sent).toEqual([{ signal: 'load-failed', error: 'script:TypeError', ms: 800 }]);
    expect(JSON.stringify(sent)).not.toContain('secret');
  });

  it('errors after the first frame are not load failures', () => {
    const { sent, signals } = setup();
    signals.frame();
    signals.error('loop:Error');
    expect(sent.map((s) => s.signal)).toEqual(['first-frame']);
  });

  it('error types never carry odd names or messages', () => {
    expect(errorType('just a string', 'window')).toBe('window:Unknown');
    const odd = new Error('x');
    odd.name = 'Kid name <script>';
    expect(errorType(odd, 'physics')).toBe('physics:Unknown');
    expect(errorType(new RangeError('x'), 'start')).toBe('start:RangeError');
  });

  it('reports the time from the first frame to the first input', () => {
    const { sent, signals, at } = setup();
    at(1000);
    signals.frame();
    run(signals, 0, 1);
    at(3500);
    run(signals, 1, 1, { pressing: () => true });
    expect(sent.filter((s) => s.signal === 'first-input')).toEqual([
      { signal: 'first-input', ms: 2500 },
    ]);
  });

  it('a run with nothing changing for a minute is stalled, once', () => {
    const { sent, signals } = setup();
    signals.frame();
    run(signals, 0, STALL_SECONDS + 30, { pressing: (t) => t > 40 && t < 41 });
    const stalls = sent.filter((s) => s.signal === 'stalled');
    expect(stalls).toEqual([
      { signal: 'stalled', seconds: STALL_SECONDS, level: 1, pressing: true },
    ]);
  });

  it('an idle stall says the kid was not pressing', () => {
    const { sent, signals } = setup();
    run(signals, 0, STALL_SECONDS + 1);
    expect(sent).toContainEqual({
      signal: 'stalled',
      seconds: STALL_SECONDS,
      level: 1,
      pressing: false,
    });
  });

  it('score, level or lives changing is progress', () => {
    const { sent, signals } = setup();
    // The score goes up every 40 seconds: never a stall.
    run(signals, 0, 200, { state: (t) => ({ score: Math.floor(t / 40) }) });
    // A level change every 50 seconds.
    run(signals, 200, 200, { state: (t) => ({ sceneIndex: Math.floor(t / 50), score: 5 }) });
    expect(sent.filter((s) => s.signal === 'stalled')).toEqual([]);
  });

  it('a finished run is not stalled, and Play again starts a new run', () => {
    const { sent, signals } = setup();
    run(signals, 0, 90, { state: () => ({ status: 'won' }) });
    expect(sent).toEqual([]);
    run(signals, 0, STALL_SECONDS + 1, {}, 1);
    run(signals, 0, STALL_SECONDS + 1, {}, 2);
    expect(sent.filter((s) => s.signal === 'stalled')).toHaveLength(2);
  });

  it('reads the world only now and then', () => {
    const { signals } = setup();
    let reads = 0;
    for (let i = 0; i < 600; i++)
      signals.step(false, 0, () => {
        reads++;
        return playing(i / 60);
      });
    expect(reads).toBeLessThanOrEqual(600 / READ_EVERY + 1);
  });
});
