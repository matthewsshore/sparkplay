import { MOVEMENT_BEHAVIORS, type MovementStyle } from '@sparkplay/spec';
import { randomSeed, resolveGameOptions, type GameOptions } from './config.js';
import { buttonLayout, type ScreenButton } from './input/buttons.js';
import { attachDomInput, readGamepads } from './input/dom.js';
import { focusOnStart } from './input/focus.js';
import { deviceInfo, FrameMeter } from './frame-meter.js';
import { keyHint, showKeyHint } from './input/key-hint.js';
import { showTurnCard } from './input/turn-card.js';
import { InputMapper } from './input/mapper.js';
import type { GameView } from './phaser/start.js';
import { FixedStepLoop } from './runtime/loop.js';
import { ErrorReporter, type GameInfo } from './error-report.js';
import { RestartGate } from './hud/restart-gate.js';
import { PlayReporter } from './play-report.js';
import { errorType, PlaySignals, type PlaySignal } from './play-signals.js';
import { installLockdown, type LockdownTarget } from './lockdown.js';
import { GameSession } from './session.js';
import { groundPhysicsLoaded, loadGroundPhysics, needsGroundPhysics } from './runtime/ground.js';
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

/**
 * Build flag set by each game's vite.config.ts from its manifest: `"2d"` or `"3d"`. With it,
 * the bundler leaves out the drawing layer the game doesn't use. Undefined elsewhere (unit
 * tests), where the manifest decides at run time.
 */
declare const __SPARK_VIEW__: string | undefined;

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

/** The page around the game (the host app), or undefined when the game has the whole page. */
function hostFrame(): Window | undefined {
  return typeof window !== 'undefined' && window.parent !== window ? window.parent : undefined;
}

/** Play signals for the host app (`play-signals.ts`), or undefined outside a frame. */
function playSignals(): PlaySignals | undefined {
  const host = hostFrame();
  return host
    ? new PlaySignals(
        (signal: PlaySignal) => host.postMessage({ type: 'sparkplay:signal', ...signal }, '*'),
        () => performance.now(),
      )
    : undefined;
}

/**
 * Validates the manifest and starts the game in the page: loads the first scene, spawns its
 * entities, maps keyboard, touch, tilt and gamepad input to actions, and runs the game loop at
 * a fixed 60 steps per second.
 */
export function createGame(options: GameOptions): SparkGame {
  try {
    return startGame(options);
  } catch (error) {
    // A game that can't even start (a bad manifest, a script that throws while loading).
    playSignals()?.error(errorType(error, 'start'));
    throw error;
  }
}

function startGame(options: GameOptions): SparkGame {
  const resolved = resolveGameOptions(options);
  // A shaped ground walks with Rapier, whose WebAssembly loads first (a moment).
  if (needsGroundPhysics(resolved.manifest) && !groundPhysicsLoaded()) {
    let game: SparkGame | undefined;
    let stopped = false;
    void loadGroundPhysics().then(
      () => {
        if (!stopped) game = createGame(options);
      },
      (error: unknown) => {
        const inFrame = typeof window !== 'undefined' && window.parent !== window;
        playSignals()?.error(errorType(error, 'physics'));
        new ErrorReporter({
          ...(options.onError && { onError: options.onError }),
          ...(inFrame && { parent: window.parent }),
        }).report(error, 'window', {
          game: resolved.manifest.title,
          sceneId: resolved.manifest.scenes[0]!.id,
          step: 0,
          seed: resolved.seed,
          inputLog: [],
        });
      },
    );
    return {
      get seed() {
        return game?.seed ?? resolved.seed;
      },
      destroy: () => {
        stopped = true;
        game?.destroy();
      },
    };
  }
  // Before anything else runs: games can't reach the network or leave the page.
  installLockdown(window as unknown as LockdownTarget);
  const peek = resolved.sneakPeek;
  const inFrame = typeof window !== 'undefined' && window.parent !== window;
  const reporter = new ErrorReporter({
    ...(options.onError && { onError: options.onError }),
    ...(inFrame && { parent: window.parent }),
  });
  // Whether the game loads, how fast, and whether kids get going (nothing personal).
  const signals = playSignals();
  const reportError: ErrorReporter['report'] = (error, source, info, script) => {
    signals?.error(errorType(error, source));
    return reporter.report(error, source, info, script);
  };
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
    (error, script) => reportError(error, 'script', infoOf(), script),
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
  // How play goes (starts, wins, losses), for the host page; only when the game is in a frame.
  const plays =
    inFrame &&
    new PlayReporter(resolved.manifest.scenes.length, (event) =>
      window.parent.postMessage({ type: 'sparkplay:play', ...event }, '*'),
    );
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
      reportError(error, 'loop', infoOf());
    }
    reportPeekEnd();
    if (plays)
      plays.update(world.status, session.generation, () => {
        const state = world.getState();
        return { ...state, time: world.time, sceneIndex: world.sceneIndex };
      });
    if (signals)
      signals.step(device.actions.length > 0 || device.pointer !== null, session.generation, () =>
        world.getState(),
      );
    if (restartGate.update(world.status === 'playing', sample.actions.includes('primary'))) {
      session.restart(nextSeed());
      peekReported = false;
    }
  };
  const loop = new FixedStepLoop(runStep);
  // Landscape games on a phone held upright ask to be turned, and wait until they are.
  const turnCard =
    resolved.width > resolved.height
      ? showTurnCard({ width: resolved.width, height: resolved.height })
      : undefined;
  // How smoothly it runs on this device, for the host app (a kid test shows every device's).
  const frames =
    inFrame &&
    new FrameMeter((report) =>
      window.parent.postMessage({ type: 'sparkplay:frames', ...report, ...deviceInfo() }, '*'),
    );
  const onFrame = (deltaMs: number) => {
    input.gamepads(readGamepads(navigator));
    signals?.frame();
    if (turnCard?.showing()) return;
    if (frames) frames.frame(deltaMs);
    loop.advance(deltaMs);
  };
  const manifestView = resolved.manifest.display?.view ?? '2d';
  if (typeof __SPARK_VIEW__ !== 'undefined' && __SPARK_VIEW__ !== manifestView) {
    throw new Error(
      `createGame: this build is for a ${__SPARK_VIEW__} game but the manifest says "${manifestView}". Rebuild the game.`,
    );
  }
  const view3d =
    typeof __SPARK_VIEW__ !== 'undefined' ? __SPARK_VIEW__ === '3d' : manifestView === '3d';
  let destroyed = false;
  let detachInput: (() => void) | undefined;
  let removeTestApi: (() => void) | undefined;
  let view: GameView | undefined;
  const attachInput = (
    canvas: HTMLCanvasElement,
    mapPointer?: (p: { x: number; y: number }) => { x: number; y: number },
  ) => {
    if (destroyed) return;
    const tiltRequest = tiltPermissionRequest();
    detachInput = attachDomInput(canvas, window, input, {
      buttons,
      width: resolved.width,
      height: resolved.height,
      tilt: resolved.manifest.controls === 'tilt',
      ...(tiltRequest && { requestTiltPermission: tiltRequest }),
      ...(mapPointer && { mapPointer }),
      focus: () => window.focus(),
    });
    // The keyboard from the start, where the browser allows it (a game in the app's frame is also
    // given it by the page; Chromium 158+ lets only the page do that, see input/focus.ts).
    focusOnStart(window, document);
  };
  const sketch = peek?.sketch ?? false;
  // Each drawing layer is its own file, loaded on demand: 2D games never download Three.js
  // and 3D games never download Phaser.
  const started: Promise<GameView> = view3d
    ? import('./three/view.js').then(({ createThreeView }) => {
        const parent =
          typeof resolved.parent === 'string'
            ? document.getElementById(resolved.parent)
            : resolved.parent;
        if (!parent)
          throw new Error(`createGame: no element with id ${JSON.stringify(resolved.parent)}.`);
        const three = createThreeView({
          parent,
          width: resolved.width,
          height: resolved.height,
          backgroundColor: resolved.backgroundColor,
          session,
          onFrame,
          slots: resolved.slots,
          buttons,
          sketch,
          preserveDrawingBuffer: TEST_BUILD,
        });
        attachInput(three.inputCanvas, (p) => three.mapPointer(p));
        return {
          capture: (options) => Promise.resolve(three.capture(options)),
          animations: () => three.animations(),
          onScreen: () => three.onScreen(),
          destroy: () => three.destroy(),
        };
      })
    : import('./phaser/start.js').then(({ startPhaserView }) =>
        startPhaserView({
          parent: resolved.parent,
          width: resolved.width,
          height: resolved.height,
          backgroundColor: resolved.backgroundColor,
          session,
          onFrame,
          slots: resolved.slots,
          buttons,
          sketch,
          onReady: attachInput,
        }),
      );
  // On a computer, say which keys to press (touch screens get on-screen buttons). Not in test
  // builds, so QA's screenshots show only the game.
  let removeKeyHint: (() => void) | undefined;
  const hint = keyHint(movement, resolved.manifest.controls);
  started
    .then((v) => {
      if (destroyed) v.destroy();
      else {
        view = v;
        if (hint && !touchScreen && !TEST_BUILD && typeof document !== 'undefined')
          removeKeyHint = showKeyHint(hint);
      }
    })
    .catch((error: unknown) => reportError(error, 'window', infoOf()));

  if (TEST_BUILD) {
    testInput = new TestInput();
    const api = createTestApi({
      session,
      loop,
      testInput,
      runStep,
      screenshot: (options) => started.then((v) => v.capture(options)),
      animations: () => view?.animations?.() ?? [],
      onScreen: () => view?.onScreen?.(),
    });
    removeTestApi = installTestApi(window, api);
  }
  // Uncaught errors and promise rejections anywhere in the page.
  const onWindowError = (event: ErrorEvent) =>
    reportError(event.error ?? event.message, 'window', infoOf());
  const onRejection = (event: PromiseRejectionEvent) =>
    reportError(event.reason, 'window', infoOf());
  window.addEventListener('error', onWindowError);
  window.addEventListener('unhandledrejection', onRejection);

  return {
    get seed() {
      return session.world.seed;
    },
    destroy: () => {
      destroyed = true;
      detachInput?.();
      removeKeyHint?.();
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onRejection);
      removeTestApi?.();
      turnCard?.remove();
      view?.destroy();
    },
  };
}
