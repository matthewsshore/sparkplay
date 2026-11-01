import * as Phaser from 'phaser';
import { resolveGameOptions, type GameOptions } from './config.js';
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

/**
 * Validates the manifest and starts the game in the page: loads the first scene, spawns its
 * entities and runs the game loop at a fixed 60 steps per second.
 */
export function createGame(options: GameOptions): SparkGame {
  const resolved = resolveGameOptions(options);
  const world = new World(resolved.manifest, { seed: resolved.seed, scripts: resolved.scripts });
  const loop = new FixedStepLoop(() => world.step());
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: resolved.parent,
    width: resolved.width,
    height: resolved.height,
    backgroundColor: resolved.backgroundColor,
    banner: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: new RuntimeScene(world, loop),
  });
  return {
    seed: resolved.seed,
    destroy: () => game.destroy(true),
  };
}
