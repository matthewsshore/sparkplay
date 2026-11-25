/// <reference path="../spark-window.d.ts" />
/**
 * Random-input fuzzing inside the game page (QA layer 3b). Self-contained: Playwright sends
 * the function source to the page. Its own random numbers come from `fuzzSeed`, so a fuzz run
 * is repeatable too; the game itself keeps using its seeded SDK randomness.
 */
import type { InputLogEntry } from '@sparkplay/sdk/headless';

export interface FuzzOptions {
  /** Seed for the fuzzer's choices. */
  fuzzSeed: number;
  /** Game seed for each round (round n uses gameSeed + n). */
  gameSeed: number;
  /** Total game seconds to fuzz for. */
  seconds: number;
  screen: { width: number; height: number };
}

export interface FuzzRound {
  gameSeed: number;
  seconds: number;
  status: string;
  maxEntities: number;
  badPosition: string | null;
  /** Errors logged during this round. */
  errors: string[];
  inputLog: InputLogEntry[];
}

export function runFuzz(o: FuzzOptions): FuzzRound[] {
  const spark = window.__spark;
  let s = o.fuzzSeed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const ACTIONS = ['left', 'right', 'up', 'down', 'primary'];
  const rounds: FuzzRound[] = [];
  // Catch errors per round (console errors from the SDK's reporter, and uncaught ones).
  let roundErrors: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    roundErrors.push(args.map(String).join(' '));
    originalError.apply(console, args);
  };
  const onError = (e: ErrorEvent) => roundErrors.push(`Uncaught: ${e.message}`);
  window.addEventListener('error', onError);
  let budget = Math.round(o.seconds * 60);
  spark.setTimeScale(0);
  for (let round = 0; budget > 0 && round < 20; round++) {
    const gameSeed = o.gameSeed + round;
    spark.restart(gameSeed);
    spark.setCheat('invincible', true);
    let maxEntities = 0;
    let badPosition: string | null = null;
    roundErrors = [];
    let state = spark.getState();
    while (budget > 0 && state.status === 'playing' && !badPosition) {
      // Hold a random set of actions (and maybe a finger somewhere) for 0.1 to 0.6 s.
      const actions = ACTIONS.filter(() => rand() < 0.3);
      const pointer =
        rand() < 0.4 ? { x: rand() * o.screen.width, y: rand() * o.screen.height } : null;
      spark.sendInput({ actions, pointer });
      const hold = 6 + Math.floor(rand() * 30);
      for (let i = 0; i < hold && budget > 0; i += 3) {
        // Sometimes a quick tap on top.
        if (rand() < 0.1) spark.tap(rand() * o.screen.width, rand() * o.screen.height);
        try {
          state = spark.step(3);
        } catch (error) {
          roundErrors.push(`Uncaught: ${(error as Error).message}`);
          budget = 0;
          break;
        }
        budget -= 3;
        maxEntities = Math.max(maxEntities, state.entities.length);
        const p = state.player;
        // Runs in the page, so the limit is written out (as in `impossiblePosition`).
        const limit = 500_000;
        if (
          p &&
          (!Number.isFinite(p.x) ||
            !Number.isFinite(p.y) ||
            Math.abs(p.x) > limit ||
            Math.abs(p.y) > limit)
        ) {
          badPosition = `(${String(p.x)}, ${String(p.y)}) at step ${state.step}`;
          break;
        }
        if (state.status !== 'playing') break;
      }
    }
    spark.sendInput({});
    rounds.push({
      gameSeed,
      seconds: state.time,
      status: state.status,
      maxEntities,
      badPosition,
      errors: roundErrors,
      inputLog: spark.getInputLog(),
    });
  }
  console.error = originalError;
  window.removeEventListener('error', onError);
  return rounds;
}
