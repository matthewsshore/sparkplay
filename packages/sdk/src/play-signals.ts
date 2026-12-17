/**
 * Play signals: a few numbers that say whether a game works for the kids who play it, sent to
 * the host app as `{ type: 'sparkplay:signal', ...signal }` messages (the host knows which game
 * and version is playing and stores them; `/admin/report` sums them up per version).
 *
 * - `load-failed`: an error before the first frame (or `createGame` threw), with its type only
 * - `first-frame`: milliseconds from the page opening to the first frame drawn
 * - `first-input`: milliseconds from the first frame to the kid's first press, tap or tilt
 * - `stalled`: a run went 60 game seconds with nothing changing (score, level, lives, result)
 *
 * The host adds the rest: quitting within 20 seconds of the first frame (it sees the kid leave
 * the game screen) and the median frames a second (`FrameMeter`'s reports).
 *
 * Nothing personal: no messages, no text, nothing the kid typed or said; only numbers and an
 * error's type. Output only; it never affects the game, so it may read the real clock.
 */
import type { ErrorSource } from './error-report.js';

/** A run with no progress for this many game seconds is stalled. */
export const STALL_SECONDS = 60;
/** Steps between looks at the world (the game runs 60 steps a second). */
export const READ_EVERY = 30;

export type PlaySignal =
  | { signal: 'load-failed'; error: string; ms: number }
  | { signal: 'first-frame'; ms: number }
  | { signal: 'first-input'; ms: number }
  | {
      signal: 'stalled';
      /** Game seconds into the run when it stalled. */
      seconds: number;
      /** 1-based level. */
      level: number;
      /** True if the kid pressed something during the stalled minute (stuck), false if idle. */
      pressing: boolean;
    };

/** What the signals read from the world each step. */
export interface SignalState {
  status: string;
  score: number;
  sceneIndex: number;
  lives: number | null;
  /** Game seconds. */
  time: number;
}

/**
 * An error's type, safe to store: where it happened and the kind of error (`script:TypeError`,
 * `window:Error`, `physics:Error`), never its message.
 */
export function errorType(error: unknown, source: ErrorSource | 'physics' | 'start'): string {
  const name =
    error instanceof Error && /^[A-Za-z]{1,40}$/.test(error.name) ? error.name : 'Unknown';
  return `${source}:${name}`;
}

export class PlaySignals {
  private firstFrameAt: number | null = null;
  private inputSeen = false;
  private loadFailed = false;
  private generation = -1;
  private progressKey = '';
  private progressAt = 0;
  private pressedSinceProgress = false;
  private stallReported = false;
  private steps = 0;

  constructor(
    private readonly post: (signal: PlaySignal) => void,
    /** Milliseconds since the page opened (`performance.now()` in a browser). */
    private readonly now: () => number,
  ) {}

  /** True once the first frame was drawn. */
  get loaded(): boolean {
    return this.firstFrameAt !== null;
  }

  /** Each frame the view draws. */
  frame(): void {
    if (this.firstFrameAt !== null || this.loadFailed) return;
    this.firstFrameAt = this.now();
    this.post({ signal: 'first-frame', ms: Math.round(this.firstFrameAt) });
  }

  /** Each error the game reports: before the first frame it means the game didn't load. */
  error(type: string): void {
    if (this.firstFrameAt !== null || this.loadFailed) return;
    this.loadFailed = true;
    this.post({ signal: 'load-failed', error: type, ms: Math.round(this.now()) });
  }

  /**
   * Each step, with whether the kid is pressing anything (device input only, never QA's) and
   * the session's generation (it changes on Play again). `read` gives the world; it is read
   * every `READ_EVERY` steps (twice a game second), which is plenty to see progress.
   */
  step(pressing: boolean, generation: number, read: () => SignalState): void {
    if (pressing && !this.inputSeen && this.firstFrameAt !== null) {
      this.inputSeen = true;
      this.post({
        signal: 'first-input',
        ms: Math.max(0, Math.round(this.now() - this.firstFrameAt)),
      });
    }
    if (pressing) this.pressedSinceProgress = true;
    const newRun = generation !== this.generation;
    if (!newRun && ++this.steps % READ_EVERY !== 0) return;
    const state = read();
    const key = `${state.status}|${state.score}|${state.sceneIndex}|${state.lives ?? ''}`;
    if (newRun || key !== this.progressKey) {
      if (newRun) this.stallReported = false;
      this.generation = generation;
      this.steps = 0;
      this.progressKey = key;
      this.progressAt = state.time;
      this.pressedSinceProgress = pressing;
      return;
    }
    if (this.stallReported || state.status !== 'playing') return;
    if (state.time - this.progressAt < STALL_SECONDS) return;
    this.stallReported = true;
    this.post({
      signal: 'stalled',
      seconds: Math.round(state.time),
      level: state.sceneIndex + 1,
      pressing: this.pressedSinceProgress,
    });
  }
}
