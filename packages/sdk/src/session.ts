/**
 * A play session: the current World, and "play again", which swaps in a fresh World. Swapping
 * (rather than resetting fields) guarantees nothing from the old run leaks into the new one.
 */
import type { GameManifest } from '@sparkplay/spec';
import { World, type ScriptFn, type WorldOptions } from './runtime/world.js';

export class GameSession {
  private current: World;
  private restarts = 0;

  constructor(
    private readonly manifest: GameManifest,
    private readonly scripts: Readonly<Record<string, ScriptFn>>,
    seed: number,
    private readonly sneakPeek?: WorldOptions['sneakPeek'],
    private readonly onScriptError?: WorldOptions['onScriptError'],
  ) {
    this.current = new World(manifest, this.options(seed));
  }

  private options(seed: number): WorldOptions {
    return {
      seed,
      scripts: this.scripts,
      ...(this.sneakPeek && { sneakPeek: this.sneakPeek }),
      ...(this.onScriptError && { onScriptError: this.onScriptError }),
    };
  }

  get world(): World {
    return this.current;
  }

  /** How many times the game was restarted (renderers use it to notice a new world). */
  get generation(): number {
    return this.restarts;
  }

  /** Starts the game over from the first scene with `seed`. */
  restart(seed: number): void {
    this.current.dispose();
    this.current = new World(this.manifest, this.options(seed));
    this.restarts++;
  }
}
