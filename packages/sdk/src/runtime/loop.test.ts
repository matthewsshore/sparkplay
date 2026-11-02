import { describe, expect, it } from 'vitest';
import { FixedStepLoop, MAX_FRAME_MS, STEPS_PER_SECOND } from './loop.js';

function counter() {
  let steps = 0;
  const loop = new FixedStepLoop(() => steps++);
  return { loop, steps: () => steps };
}

describe('FixedStepLoop', () => {
  it('runs 60 steps per second whatever the frame rate', () => {
    for (const fps of [30, 60, 144, 7]) {
      const { loop, steps } = counter();
      for (let i = 0; i < fps * 10; i++) loop.advance(1000 / fps);
      // Float rounding may leave the last step in the accumulator.
      expect(Math.abs(steps() - STEPS_PER_SECOND * 10)).toBeLessThanOrEqual(1);
    }
  });

  it('carries leftover time to the next frame', () => {
    const { loop, steps } = counter();
    expect(loop.advance(10)).toBe(0);
    expect(loop.advance(10)).toBe(1);
    expect(steps()).toBe(1);
  });

  it('cuts very long frames so the game does not jump ahead', () => {
    const { loop } = counter();
    expect(loop.advance(10_000)).toBe(Math.floor((MAX_FRAME_MS * STEPS_PER_SECOND) / 1000));
  });

  it('applies the time scale', () => {
    const { loop } = counter();
    loop.setTimeScale(10);
    expect(loop.advance(101)).toBe(60);
    loop.setTimeScale(0);
    expect(loop.advance(100)).toBe(0);
  });

  it('ignores bad frame times', () => {
    const { loop } = counter();
    expect(loop.advance(-5)).toBe(0);
    expect(loop.advance(Number.NaN)).toBe(0);
  });

  it.each([-1, 10.5, Number.POSITIVE_INFINITY])('rejects time scale %s', (scale) => {
    expect(() => counter().loop.setTimeScale(scale)).toThrow(/Time scale must be/);
  });
});
