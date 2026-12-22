/**
 * `window.__spark`: the test API QA uses to drive and inspect a game. It exists only in test
 * builds (`vite build --mode test`); production builds strip it completely.
 */
import { MAX_TIME_SCALE, type FixedStepLoop } from '../runtime/loop.js';
import {
  CHEAT_NAMES,
  type Cheats,
  type EntityState,
  type InputLogEntry,
  type Point,
  type WorldState,
} from '../runtime/world.js';
import { checkSeed } from '../runtime/rng.js';
import type { GameSession } from '../session.js';
import type { TestInput } from './test-input.js';

/** Bumped when the test API changes in a way QA must know about. */
export const TEST_API_VERSION = 1;

/** Most steps one `step()` call may run (10 minutes of game time). */
export const MAX_STEPS_PER_CALL = 36_000;

export interface TestState extends WorldState {
  /** Current time scale (0 = paused). */
  timeScale: number;
  /** The player's entity, or null if it isn't in the scene. */
  player: EntityState | null;
}

export interface TestInputRequest {
  /** Actions to hold until the next `sendInput` (e.g. `["left"]`). Default: none. */
  actions?: string[];
  /** Pointer position in screen pixels to hold, or null. Default: null. */
  pointer?: Point | null;
}

export interface SparkTestApi {
  readonly version: number;
  /** The run's seed. With `getInputLog()`, it replays the run. */
  readonly seed: number;
  /** A snapshot of the game: scene, time, entities, input, cheats, player. */
  getState(): TestState;
  /**
   * Holds input actions and pointer until the next call (merged with any real input).
   * Takes effect on the next step.
   */
  sendInput(input: TestInputRequest): void;
  /** A quick tap at (`x`, `y`) screen pixels: `primary` plus pointer for one step. */
  tap(x: number, y: number): void;
  /** Runs `count` game steps right now (default 1; 60 steps = 1 game second). */
  step(count?: number): TestState;
  /** Game speed: 0 pauses, 1 is normal, up to 10x. Doesn't affect `step()`. */
  setTimeScale(scale: number): void;
  /** Turns a cheat on or off from the next step on. Cheats: `invincible`. */
  setCheat(name: keyof Cheats, on: boolean): void;
  /** Moves the player to world position (`x`, `y`) on the next step. */
  teleport(x: number, y: number): void;
  /** Every input change (and cheat/teleport) so far, for replays. */
  getInputLog(): InputLogEntry[];
  /**
   * A PNG data URL of the current frame. `full`: in a 3D game, draw it the way a phone with a
   * GPU does (full resolution, shadows, glow, reflections) even where the browser has none
   * (QA's headless browser draws its own frames faster and plainer). Changes nothing else.
   */
  screenshot(options?: ScreenshotOptions): Promise<string>;
  /** Starts the game over from the first scene, with the same seed or the one given. */
  restart(seed?: number): TestState;
  /**
   * The animation each drawn model is playing, as of the last frame drawn (3D games; only
   * models with animations, such as a rigged hero, pet or danger). Empty in 2D games.
   */
  animations(): DrawnAnimation[];
  /**
   * Where each thing with a picture is in the frame `screenshot()` returns, in its pixels. In a 3D
   * game that is where the 3D camera shows it, not its world position less `camera` (a side-on
   * level is framed closer, a walk-around one is seen from behind the hero). Read it right after a
   * screenshot. Things outside the frame are listed too, with a spot outside it.
   */
  onScreen(): DrawnBox[];
}

/** One drawn entity's box on the screen (`__spark.onScreen()`): its middle and its size. */
export interface DrawnBox {
  /** The entity's id in the world (`EntityState.id`). */
  id: number;
  /** Its entity name in the manifest. */
  entity: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One drawn entity's animation (`__spark.animations()`). */
export interface DrawnAnimation {
  /** The entity's id in the world (`EntityState.id`). */
  id: number;
  /** Its entity name in the manifest. */
  entity: string;
  /** The animation playing (`idle`, `walk`, `run`, `jump`...), or the slot's `motion`. */
  clip: string;
}

export interface TestApiDeps {
  session: GameSession;
  loop: FixedStepLoop;
  testInput: TestInput;
  /** Runs one game step exactly like the game loop does (input, then world step). */
  runStep: () => void;
  screenshot: (options?: ScreenshotOptions) => Promise<string>;
  /** The view's drawn animations (none until a 3D view is drawing). */
  animations?: () => DrawnAnimation[];
  /** Where a 3D view draws things; undefined in 2D, where the world's camera is the screen's. */
  onScreen?: () => DrawnBox[] | undefined;
}

export interface ScreenshotOptions {
  /** Draw the frame the way a kid's device does: full resolution, shadows and glow. */
  full?: boolean;
}

function fail(message: string): never {
  throw new Error(`__spark.${message}`);
}

function checkPoint(what: string, x: unknown, y: unknown): Point {
  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    fail(`${what}: x and y must be numbers, got (${String(x)}, ${String(y)}).`);
  }
  return { x, y };
}

export function createTestApi(deps: TestApiDeps): SparkTestApi {
  const { session, loop, testInput, runStep } = deps;

  const getState = (): TestState => {
    const world = session.world;
    const state = world.getState();
    const player = world.player;
    return { ...state, timeScale: loop.timeScale, player: player ? { ...player } : null };
  };

  return Object.freeze({
    version: TEST_API_VERSION,
    get seed() {
      return session.world.seed;
    },
    getState,
    sendInput(input: TestInputRequest) {
      if (typeof input !== 'object' || input === null) {
        fail('sendInput: pass an object like { actions: ["left"], pointer: { x, y } }.');
      }
      const actions = input.actions ?? [];
      if (!Array.isArray(actions) || actions.some((a) => typeof a !== 'string' || a === '')) {
        fail(`sendInput: actions must be a list of action names, got ${JSON.stringify(actions)}.`);
      }
      const pointer =
        input.pointer === undefined || input.pointer === null
          ? null
          : checkPoint('sendInput: pointer', input.pointer.x, input.pointer.y);
      testInput.set(actions, pointer);
    },
    tap(x: number, y: number) {
      const p = checkPoint('tap', x, y);
      testInput.tap(p.x, p.y);
    },
    step(count = 1) {
      if (!Number.isInteger(count) || count < 0 || count > MAX_STEPS_PER_CALL) {
        fail(
          `step: count must be a whole number from 0 to ${MAX_STEPS_PER_CALL}, got ${String(count)}.`,
        );
      }
      for (let i = 0; i < count; i++) runStep();
      return getState();
    },
    setTimeScale(scale: number) {
      if (
        typeof scale !== 'number' ||
        !Number.isFinite(scale) ||
        scale < 0 ||
        scale > MAX_TIME_SCALE
      ) {
        fail(
          `setTimeScale: scale must be a number from 0 to ${MAX_TIME_SCALE}, got ${String(scale)}.`,
        );
      }
      loop.setTimeScale(scale);
    },
    setCheat(name: keyof Cheats, on: boolean) {
      if (!(CHEAT_NAMES as readonly string[]).includes(name)) {
        fail(`setCheat: unknown cheat ${JSON.stringify(name)}. Cheats: ${CHEAT_NAMES.join(', ')}.`);
      }
      if (typeof on !== 'boolean') fail(`setCheat: "on" must be true or false.`);
      session.world.setCheat(name, on);
    },
    teleport(x: number, y: number) {
      const p = checkPoint('teleport', x, y);
      if (!session.world.player) fail('teleport: the player is not in the current scene.');
      session.world.teleportPlayer(p.x, p.y);
    },
    getInputLog: () => session.world.inputLog,
    screenshot: (options?: ScreenshotOptions) => deps.screenshot(options),
    animations: () => deps.animations?.() ?? [],
    onScreen() {
      const drawn = deps.onScreen?.();
      if (drawn) return drawn;
      const { camera, manifest, liveEntities } = session.world;
      return liveEntities
        .filter((e) => manifest.entities[e.entity]?.asset !== undefined)
        .map((e) => ({
          id: e.id,
          entity: e.entity,
          x: e.x - camera.x,
          y: e.y - camera.y,
          width: e.width,
          height: e.height,
        }));
    },
    restart(seed?: number) {
      let next = session.world.seed;
      if (seed !== undefined) {
        try {
          next = checkSeed(seed);
        } catch (error) {
          fail(`restart: ${(error as Error).message}`);
        }
      }
      session.restart(next);
      return getState();
    },
  });
}

/** Puts the test API on `target` (the window) as `__spark`. Returns a function that removes it. */
export function installTestApi(target: object, api: SparkTestApi): () => void {
  Object.defineProperty(target, '__spark', { value: api, configurable: true, enumerable: false });
  return () => {
    delete (target as { __spark?: unknown }).__spark;
  };
}
