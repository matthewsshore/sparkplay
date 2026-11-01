import * as Phaser from 'phaser';
import { resolveGameOptions, type GameOptions } from './config.js';

/** A running game. Games never get the underlying Phaser objects. */
export interface SparkGame {
  /** Stops the game and removes its canvas from the page. */
  destroy(): void;
}

class BlankScene extends Phaser.Scene {
  private readonly title: string;

  constructor(title: string) {
    super('blank');
    this.title = title;
  }

  create(): void {
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2, this.title, {
        fontFamily: 'sans-serif',
        fontSize: '64px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
  }
}

/**
 * Starts a game in the page. For now this shows a single blank scene with a title;
 * manifest loading arrives with the SDK runtime.
 */
export function createGame(options: GameOptions): SparkGame {
  const resolved = resolveGameOptions(options);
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
    scene: new BlankScene(resolved.title),
  });
  return {
    destroy: () => game.destroy(true),
  };
}
