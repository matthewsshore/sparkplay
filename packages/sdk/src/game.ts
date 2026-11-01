import * as Phaser from 'phaser';
import { resolveGameOptions, type GameOptions } from './config.js';
import { attachDomInput, readGamepads } from './input/dom.js';
import { InputMapper } from './input/mapper.js';
import { RuntimeScene } from './phaser/runtime-scene.js';
import { FixedStepLoop } from './runtime/loop.js';
import { World } from './runtime/world.js';

/** A running game. Games never get the underlying Phaser objects. */
export interface SparkGame {
  /** The seed this run uses. With the same inputs, the same seed replays the same game. */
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
  const world = new World(resolved.manifest, { seed: resolved.seed, scripts: resolved.scripts });
  const input = new InputMapper();
  const loop = new FixedStepLoop(() => {
    // Input is sampled once per step, so it is stamped with the step it applies to.
    const sample = input.sample();
    world.setInput(sample.actions, sample.pointer);
    world.step();
  });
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
    // The SDK's input layer handles all input; Phaser's would compete with it.
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: new RuntimeScene(world, onFrame),
  });

  let detachInput: (() => void) | undefined;
  let destroyed = false;
  game.events.once(Phaser.Core.Events.READY, () => {
    if (destroyed) return;
    const tiltRequest = tiltPermissionRequest();
    detachInput = attachDomInput(game.canvas, window, input, {
      width: resolved.width,
      height: resolved.height,
      tilt: resolved.manifest.controls === 'tilt',
      ...(tiltRequest && { requestTiltPermission: tiltRequest }),
    });
  });

  return {
    seed: resolved.seed,
    destroy: () => {
      destroyed = true;
      detachInput?.();
      game.destroy(true);
    },
  };
}
