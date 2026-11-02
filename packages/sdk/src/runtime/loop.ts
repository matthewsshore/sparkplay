/**
 * Fixed-timestep loop. Real frame time is turned into whole simulation steps, so the game
 * state depends only on the number of steps (and inputs), never on the frame rate.
 */

/** Simulation steps per second of game time. */
export const STEPS_PER_SECOND = 60;
/** Length of one step in game seconds. */
export const STEP_SECONDS = 1 / STEPS_PER_SECOND;

/** Longest real frame counted, in ms. Longer frames (tab in background, debugger) are cut. */
export const MAX_FRAME_MS = 250;
/** Fastest allowed time scale (QA runs games up to 10x). */
export const MAX_TIME_SCALE = 10;

const STEP_MS = 1000 / STEPS_PER_SECOND;

export class FixedStepLoop {
  private accumulatorMs = 0;
  private scale = 1;

  constructor(private readonly onStep: () => void) {}

  /** How many game seconds pass per real second (0 pauses, max {@link MAX_TIME_SCALE}). */
  get timeScale(): number {
    return this.scale;
  }

  setTimeScale(scale: number): void {
    if (!Number.isFinite(scale) || scale < 0 || scale > MAX_TIME_SCALE) {
      throw new Error(
        `Time scale must be a number from 0 to ${MAX_TIME_SCALE}, got ${String(scale)}.`,
      );
    }
    this.scale = scale;
  }

  /** Feeds in one real frame of `realMs` milliseconds. Runs whole steps; returns how many. */
  advance(realMs: number): number {
    if (!Number.isFinite(realMs) || realMs <= 0) return 0;
    this.accumulatorMs += Math.min(realMs, MAX_FRAME_MS) * this.scale;
    let steps = 0;
    while (this.accumulatorMs >= STEP_MS) {
      this.accumulatorMs -= STEP_MS;
      this.onStep();
      steps++;
    }
    return steps;
  }
}
