export {
  DEFAULT_BACKGROUND_COLOR,
  DEFAULT_GAME_HEIGHT,
  DEFAULT_GAME_WIDTH,
  resolveGameOptions,
  type GameOptions,
  type ResolvedGameOptions,
} from './config.js';
export { createGame, type SparkGame } from './game.js';
export {
  FixedStepLoop,
  MAX_FRAME_MS,
  MAX_TIME_SCALE,
  STEP_SECONDS,
  STEPS_PER_SECOND,
} from './runtime/loop.js';
export { loadManifest, ManifestError } from './runtime/manifest.js';
export { checkSeed, MAX_SEED, Rng } from './runtime/rng.js';
export {
  DEFAULT_ENTITY_SIZE,
  World,
  type EntityState,
  type ScriptContext,
  type ScriptFn,
  type WorldOptions,
  type WorldState,
} from './runtime/world.js';
