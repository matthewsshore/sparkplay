import { describe, expect, it } from 'vitest';
import { MAX_TIMERS, secondsToSteps, Timers } from './timers.js';

/** Runs steps 1..n and returns the steps on which `log` grew. */
function runSteps(timers: Timers<null>, from: number, to: number): void {
  for (let step = from; step <= to; step++) timers.run(step, null);
}

describe('Timers', () => {
  it('converts seconds to whole steps', () => {
    expect(secondsToSteps(1)).toBe(60);
    expect(secondsToSteps(0.5)).toBe(30);
    expect(secondsToSteps(0.001)).toBe(1);
  });

  it('runs after() once, on the exact step', () => {
    const timers = new Timers<null>();
    const fired: number[] = [];
    let step = 0;
    timers.after(0.5, () => fired.push(step));
    for (step = 1; step <= 100; step++) timers.run(step, null);
    expect(fired).toEqual([30]);
    expect(timers.size).toBe(0);
  });

  it('repeats every() until cancelled', () => {
    const timers = new Timers<null>();
    let count = 0;
    const id = timers.every(0.25, () => count++);
    runSteps(timers, 1, 60);
    expect(count).toBe(4);
    expect(timers.cancel(id)).toBe(true);
    expect(timers.cancel(id)).toBe(false);
    runSteps(timers, 61, 120);
    expect(count).toBe(4);
  });

  it('runs due timers in due order, then creation order', () => {
    const timers = new Timers<null>();
    const order: string[] = [];
    timers.after(0.1, () => order.push('b'));
    timers.after(0.05, () => order.push('a'));
    timers.after(0.1, () => order.push('c'));
    // Jump straight to a later step: everything due runs, in order.
    timers.run(20, null);
    expect(order).toEqual(['a', 'b', 'c']);
  });

  it('lets a callback cancel a later timer in the same step', () => {
    const timers = new Timers<null>();
    const order: string[] = [];
    let second = 0;
    timers.after(0.1, () => {
      order.push('first');
      timers.cancel(second);
    });
    second = timers.after(0.1, () => order.push('second'));
    runSteps(timers, 1, 10);
    expect(order).toEqual(['first']);
  });

  it('never runs a timer in the step that created it', () => {
    const timers = new Timers<null>();
    const fired: number[] = [];
    let step = 0;
    timers.after(1 / 60, () => {
      fired.push(step);
      timers.after(1 / 60, () => fired.push(step));
    });
    for (step = 1; step <= 3; step++) timers.run(step, null);
    expect(fired).toEqual([1, 2]);
  });

  it('clear() removes everything', () => {
    const timers = new Timers<null>();
    timers.every(1, () => {});
    timers.after(1, () => {});
    timers.clear();
    expect(timers.size).toBe(0);
  });

  it.each([0, -1, 601, Number.NaN])('rejects delay %s', (seconds) => {
    expect(() => new Timers<null>().after(seconds, () => {})).toThrow(
      /timers\.after: seconds must be more than 0 and at most 600/,
    );
  });

  it('limits how many timers can wait', () => {
    const timers = new Timers<null>();
    for (let i = 0; i < MAX_TIMERS; i++) timers.after(1, () => {});
    expect(() => timers.after(1, () => {})).toThrow(/too many timers/);
  });
});
