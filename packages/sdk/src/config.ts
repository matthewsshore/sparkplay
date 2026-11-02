import { DEFAULT_DISPLAY, type GameManifest } from '@sparkplay/spec';
import { resolveAssets, type AssetPack, type ResolvedSlot } from './assets/asset-pack.js';
import { loadManifest } from './runtime/manifest.js';
import { checkSeed, MAX_SEED } from './runtime/rng.js';
import type { ErrorReport } from './error-report.js';
import type { PeekEndReason } from './runtime/rules.js';
import { SNEAK_PEEK_SECONDS, type ScriptFn } from './runtime/world.js';

/** Options for {@link createGame}. */
export interface GameOptions {
  /** The DOM element, or its id, that the game canvas is mounted into. */
  parent: string | HTMLElement;
  /** The game manifest (usually imported from `manifest.json`). It is validated first. */
  manifest: unknown;
  /** Script functions by name, for the manifest's `hooks`. */
  scripts?: Readonly<Record<string, ScriptFn>>;
  /** Seed for all randomness. The SDK picks one if omitted (see `SparkGame.seed`). */
  seed?: number;
  /**
   * Real art and sound by slot id, supplied by the platform's asset pipeline. Slots without
   * an entry are drawn as placeholder shapes (or stay silent).
   */
  assets?: AssetPack;
  /**
   * Sneak-peek mode: first level only, ends after `seconds` (30 to 120, default 75), sketch-style
   * art unless `sketch: false`. The host learns it ended through `onSneakPeekEnd` and a
   * `{ type: 'sparkplay:peek-end' }` message to the parent frame.
   */
  sneakPeek?: { seconds?: number; sketch?: boolean };
  /**
   * Called with a report for every error (script, game loop or page). Reports also go to the
   * console and, inside a frame, to the parent as `{ type: 'sparkplay:error', report }`.
   */
  onError?: (report: ErrorReport) => void;
  /** Called once when a sneak peek ends. */
  onSneakPeekEnd?: (info: { reason: PeekEndReason; score: number }) => void;
}

export interface ResolvedGameOptions {
  parent: string | HTMLElement;
  manifest: GameManifest;
  scripts: Readonly<Record<string, ScriptFn>>;
  seed: number;
  /** How each asset slot is drawn or played. */
  slots: ResolvedSlot[];
  /** Sneak-peek settings, or undefined for a full game. */
  sneakPeek: { seconds: number; sketch: boolean } | undefined;
  width: number;
  height: number;
  backgroundColor: string;
}

/** Display defaults: 9:16 portrait, phone first. The canvas scales to fit the screen. */
export const DEFAULT_GAME_WIDTH = DEFAULT_DISPLAY.width;
export const DEFAULT_GAME_HEIGHT = DEFAULT_DISPLAY.height;
export const DEFAULT_BACKGROUND_COLOR = '#1b1a2e';

/** A fresh seed for a normal play. Uses the platform's random source (SDK only, never games). */
export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! % (MAX_SEED + 1);
}

/**
 * Validates options and the manifest, and fills in defaults.
 * Throws an Error with a readable message (a `ManifestError` for manifest problems).
 */
export function resolveGameOptions(options: GameOptions): ResolvedGameOptions {
  const { parent } = options;
  if (typeof parent === 'string' && parent.trim() === '') {
    throw new Error('createGame: "parent" must be a non-empty element id or an HTMLElement.');
  }
  let seed: number;
  try {
    seed = options.seed === undefined ? randomSeed() : checkSeed(options.seed);
  } catch (error) {
    throw new Error(`createGame: ${(error as Error).message}`, { cause: error });
  }
  const manifest = loadManifest(options.manifest);
  return {
    parent,
    manifest,
    scripts: options.scripts ?? {},
    seed,
    slots: resolveAssets(manifest, options.assets),
    sneakPeek: options.sneakPeek && {
      seconds: options.sneakPeek.seconds ?? SNEAK_PEEK_SECONDS.default,
      sketch: options.sneakPeek.sketch ?? true,
    },
    width: manifest.display?.width ?? DEFAULT_GAME_WIDTH,
    height: manifest.display?.height ?? DEFAULT_GAME_HEIGHT,
    backgroundColor: manifest.display?.backgroundColor ?? DEFAULT_BACKGROUND_COLOR,
  };
}
