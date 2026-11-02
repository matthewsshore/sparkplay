/**
 * Step-based timers. Game code uses these instead of `setTimeout` / `setInterval`, so timed
 * events happen on exact game steps and replay identically.
 */
import { STEPS_PER_SECOND } from './loop.js';

/** Longest timer delay in game seconds. */
export const MAX_TIMER_SECONDS = 600;
/** Most timers waiting at once (guards against runaway timer loops). */
export const MAX_TIMERS = 500;

interface Timer<C> {
  id: number;
  dueStep: number;
  /** Steps between repeats; undefined for one-shot timers. */
  interval: number | undefined;
  callback: (context: C) => void;
}

/** Converts game seconds to a whole number of steps (at least 1). */
export function secondsToSteps(seconds: number): number {
  return Math.max(1, Math.round(seconds * STEPS_PER_SECOND));
}

function checkDelay(what: string, seconds: number): void {
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_TIMER_SECONDS) {
    throw new Error(
      `timers.${what}: seconds must be more than 0 and at most ${MAX_TIMER_SECONDS}, got ${String(seconds)}.`,
    );
  }
}

/** The timer methods scripts can use. */
export interface TimerApi<C> {
  /** Calls `callback` once, `seconds` of game time from now. Returns an id for `cancel`. */
  after(seconds: number, callback: (context: C) => void): number;
  /** Calls `callback` every `seconds` of game time, starting `seconds` from now. */
  every(seconds: number, callback: (context: C) => void): number;
  /** Stops a timer. Returns false if it already finished or was cancelled. */
  cancel(id: number): boolean;
}

export class Timers<C> implements TimerApi<C> {
  private timers: Timer<C>[] = [];
  private nextId = 1;
  private currentStep = 0;

  /** Number of timers waiting. */
  get size(): number {
    return this.timers.length;
  }

  after(seconds: number, callback: (context: C) => void): number {
    checkDelay('after', seconds);
    return this.add(secondsToSteps(seconds), undefined, callback);
  }

  every(seconds: number, callback: (context: C) => void): number {
    checkDelay('every', seconds);
    const steps = secondsToSteps(seconds);
    return this.add(steps, steps, callback);
  }

  cancel(id: number): boolean {
    const index = this.timers.findIndex((t) => t.id === id);
    if (index < 0) return false;
    this.timers.splice(index, 1);
    return true;
  }

  /** Removes every timer (used when a scene changes). */
  clear(): void {
    this.timers = [];
  }

  /**
   * Moves to `step` and runs every timer due by then, in due-step order, then creation order.
   * Timers added by a callback never run in the same step.
   */
  run(step: number, context: C, onError?: (error: unknown) => void): void {
    this.currentStep = step;
    const due = this.timers
      .filter((t) => t.dueStep <= step)
      .sort((a, b) => a.dueStep - b.dueStep || a.id - b.id);
    for (const timer of due) {
      // A callback earlier in this step may have cancelled it.
      if (!this.timers.includes(timer)) continue;
      if (timer.interval === undefined) this.cancel(timer.id);
      else timer.dueStep += timer.interval;
      if (!onError) {
        timer.callback(context);
        continue;
      }
      try {
        timer.callback(context);
      } catch (error) {
        onError(error);
      }
    }
  }

  private add(delaySteps: number, interval: number | undefined, callback: (context: C) => void) {
    if (typeof callback !== 'function') throw new Error('timers: callback must be a function.');
    if (this.timers.length >= MAX_TIMERS) {
      throw new Error(`timers: too many timers waiting (max ${MAX_TIMERS}). Cancel unused timers.`);
    }
    const id = this.nextId++;
    this.timers.push({ id, dueStep: this.currentStep + delaySteps, interval, callback });
    return id;
  }
}
