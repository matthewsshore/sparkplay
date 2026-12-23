/**
 * Starts the Phaser drawing layer for a 2D game. Loaded on demand by `createGame`, so a 3D game
 * never downloads Phaser (and a 2D game never downloads Three.js).
 */
import Phaser from './vendor/phaser-sparkplay.js';
import type { ResolvedSlot } from '../assets/asset-pack.js';
import type { ScreenButton } from '../input/buttons.js';
import type { GameSession } from '../session.js';
import type { DrawnAnimation, DrawnBox } from '../test-api/test-api.js';
import { RuntimeScene } from './runtime-scene.js';

export interface PhaserViewOptions {
  parent: string | HTMLElement;
  width: number;
  height: number;
  backgroundColor: string;
  session: GameSession;
  onFrame: (deltaMs: number) => void;
  slots: readonly ResolvedSlot[];
  buttons: readonly ScreenButton[];
  sketch: boolean;
  /** Called once the canvas exists, with the element that receives pointer input. */
  onReady: (inputCanvas: HTMLCanvasElement) => void;
}

/** A drawing layer, as `createGame` sees it (2D and 3D alike). */
export interface GameView {
  /** The current frame as a PNG data URL; `full` draws a 3D frame as a GPU device does. */
  capture(options?: { full?: boolean }): Promise<string>;
  /** The animation each drawn model is playing (3D games; models with animations only). */
  animations?(): DrawnAnimation[];
  /** Where each thing is drawn on the screen (3D games; in 2D the world's camera says it). */
  onScreen?(): DrawnBox[];
  destroy(): void;
}

export function startPhaserView(options: PhaserViewOptions): GameView {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: options.parent,
    width: options.width,
    height: options.height,
    backgroundColor: options.backgroundColor,
    banner: false,
    // Real frame times go to the fixed-step loop (see RuntimeScene.update).
    fps: { smoothStep: false },
    // The SDK's input layer handles all input; Phaser's would compete with it.
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    // The SDK takes the keyboard on start where allowed (input/focus.ts) and on every tap;
    // Phaser's own focus on start logs an error in the app's frame on Chromium 158+.
    autoFocus: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: new RuntimeScene(
      options.session,
      options.onFrame,
      options.slots,
      options.buttons,
      options.sketch,
    ),
  });
  game.events.once(Phaser.Core.Events.READY, () => options.onReady(game.canvas));
  return {
    capture: () =>
      new Promise<string>((resolve) => {
        game.renderer.snapshot((image) => resolve((image as HTMLImageElement).src));
      }),
    destroy: () => game.destroy(true),
  };
}
