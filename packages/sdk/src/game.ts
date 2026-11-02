import Phaser from './phaser/vendor/phaser-sparkplay.js';
import { MOVEMENT_BEHAVIORS, type MovementStyle } from '@sparkplay/spec';
import { randomSeed, resolveGameOptions, type GameOptions } from './config.js';
import { buttonLayout, type ScreenButton } from './input/buttons.js';
import { attachDomInput, readGamepads } from './input/dom.js';
import { InputMapper } from './input/mapper.js';
import { RuntimeScene } from './phaser/runtime-scene.js';
import { FixedStepLoop } from './runtime/loop.js';
import { ErrorReporter, type GameInfo } from './error-report.js';
import { RestartGate } from './hud/restart-gate.js';
import { installLockdown, type LockdownTarget } from './lockdown.js';
import { GameSession } from './session.js';
import { createTestApi, installTestApi } from './test-api/test-api.js';
import { TestInput } from './test-api/test-input.js';

/**
 * Build flag set by each game's vite.config.ts: true only in test builds
 * (`vite build --mode test`). Undefined anywhere else (unit tests, plain tsc output).
 */
declare const __SPARK_TEST__: boolean | undefined;

/**
 * True only in test builds. Production builds replace `__SPARK_TEST__` with `false`, so the
 * bundler drops every test-API branch and module.
 */
const TEST_BUILD = typeof __SPARK_TEST__ !== 'undefined' && __SPARK_TEST__;

/** A running game. Games never get the underlying Phaser objects. */
export interface SparkGame {
  /** The seed of the current run. With the same inputs, the same seed replays the same game. */
  readonly seed: number;
  /** Stops the game and removes its canvas from the page. */
  destroy(): void;
}

/** iOS asks for permission before sending tilt events; elsewhere this is undefined. */
function tiltPermissionRequest(): (() => Promise<unknown>) | undefined {
  const ctor = (globalThis as { DeviceOrientationEvent?: { requestPermission?: unknown } })
    .DeviceOrientationEvent;
  const request = ctor?.requestPermission;
  return typeof request === 'function'
    ? () => (request as () => Promise<unknown>).call(ctor)
    : undefined;
}

/**
 * Validates the manifest and starts the game in the page: loads the first scene, spawns its
 * entities, maps keyboard, touch, tilt and gamepad input to actions, and runs the game loop at
 * a fixed 60 steps per second.
 */
export function createGame(options: GameOptions): SparkGame {
  const resolved = resolveGameOptions(options);
  // Before anything else runs: games can't reach the network or leave the page.
  installLockdown(window as unknown as LockdownTarget);
  const peek = resolved.sneakPeek;
  const inFrame = typeof window !== 'undefined' && window.parent !== window;
  const reporter = new ErrorReporter({
    ...(options.onError && { onError: options.onError }),
    ...(inFrame && { parent: window.parent }),
  });
  // Filled in once the session exists (script errors can happen while it is created).
  let infoOf: () => GameInfo = () => ({
    game: resolved.manifest.title,
    sceneId: resolved.manifest.scenes[0]!.id,
    step: 0,
    seed: resolved.seed,
    inputLog: [],
  });
  const session = new GameSession(
    resolved.manifest,
    resolved.scripts,
    resolved.seed,
    peek && { seconds: peek.seconds },
    (error, script) => reporter.report(error, 'script', infoOf(), script),
  );
  infoOf = () => {
    const w = session.world;
    return {
      game: resolved.manifest.title,
      sceneId: w.scene.id,
      step: w.getState().step,
      seed: w.seed,
      inputLog: w.inputLog,
    };
  };
  let peekReported = false;
  const reportPeekEnd = () => {
    const state = session.world.getState();
    if (state.status !== 'peek-over' || peekReported || !state.peekEndReason) return;
    peekReported = true;
    const info = { reason: state.peekEndReason, score: state.score };
    options.onSneakPeekEnd?.(info);
    // The host app runs games in a frame; tell it the peek is over.
    if (typeof window !== 'undefined' && window.parent !== window) {
      window.parent.postMessage({ type: 'sparkplay:peek-end', ...info }, '*');
    }
  };
  // On-screen buttons: only for `controls: "buttons"` games, and only on touch screens.
  const touchScreen = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
  const movement = resolved.manifest.entities[resolved.manifest.player]?.behaviors.find((b) =>
    (MOVEMENT_BEHAVIORS as readonly string[]).includes(b.type),
  )?.type as MovementStyle | undefined;
  const buttons: ScreenButton[] =
    resolved.manifest.controls === 'buttons' && touchScreen
      ? buttonLayout(movement, resolved.width, resolved.height)
      : [];
  // Play again keeps a seed given to createGame (QA); otherwise each game gets a fresh one.
  const nextSeed = () => (options.seed === undefined ? randomSeed() : resolved.seed);
  const restartGate = new RestartGate();
  const input = new InputMapper();
  let testInput: TestInput | undefined;
  let reportedGeneration = session.generation;
  const runStep = () => {
    // Input is sampled once per step, so it is stamped with the step it applies to.
    const device = input.sample();
    const sample = testInput ? testInput.merge(device) : device;
    const world = session.world;
    // Each run gets a fresh error budget (play again, or a test restart).
    if (session.generation !== reportedGeneration) {
      reportedGeneration = session.generation;
      reporter.reset();
    }
    if (reporter.tooMany) return; // A broken game stops instead of flooding reports.
    world.setInput(sample.actions, sample.pointer);
    try {
      world.step();
    } catch (error) {
      reporter.report(error, 'loop', infoOf());
    }
    reportPeekEnd();
    if (restartGate.update(world.status === 'playing', sample.actions.includes('primary'))) {
      session.restart(nextSeed());
      peekReported = false;
    }
  };
  const loop = new FixedStepLoop(runStep);
  const onFrame = (deltaMs: number) => {
    input.gamepads(readGamepads(navigator));
    loop.advance(deltaMs);
  };
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: resolved.parent,
    width: resolved.width,
    height: resolved.height,
    backgroundColor: resolved.backgroundColor,
    banner: false,
    // Real frame times go to the fixed-step loop (see RuntimeScene.update).
    fps: { smoothStep: false },
    // The SDK's input layer handles all input; Phaser's would compete with it.
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: new RuntimeScene(session, onFrame, resolved.slots, buttons, peek?.sketch ?? false),
  });

  let detachInput: (() => void) | undefined;
  let removeTestApi: (() => void) | undefined;
  let destroyed = false;

  if (TEST_BUILD) {
    testInput = new TestInput();
    const api = createTestApi({
      session,
      loop,
      testInput,
      runStep,
      screenshot: () =>
        new Promise<string>((resolve) => {
          game.renderer.snapshot((image) => resolve((image as HTMLImageElement).src));
        }),
    });
    removeTestApi = installTestApi(window, api);
  }
  // Uncaught errors and promise rejections anywhere in the page.
  const onWindowError = (event: ErrorEvent) =>
    reporter.report(event.error ?? event.message, 'window', infoOf());
  const onRejection = (event: PromiseRejectionEvent) =>
    reporter.report(event.reason, 'window', infoOf());
  window.addEventListener('error', onWindowError);
  window.addEventListener('unhandledrejection', onRejection);

  game.events.once(Phaser.Core.Events.READY, () => {
    if (destroyed) return;
    const tiltRequest = tiltPermissionRequest();
    detachInput = attachDomInput(game.canvas, window, input, {
      buttons,
      width: resolved.width,
      height: resolved.height,
      tilt: resolved.manifest.controls === 'tilt',
      ...(tiltRequest && { requestTiltPermission: tiltRequest }),
    });
  });

  return {
    get seed() {
      return session.world.seed;
    },
    destroy: () => {
      destroyed = true;
      detachInput?.();
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onRejection);
      removeTestApi?.();
      game.destroy(true);
    },
  };
}
