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
  attachDomInput,
  readGamepads,
  type DomInputOptions,
  type InputCanvas,
} from './input/dom.js';
export {
  DEFAULT_KEY_MAP,
  INPUT_ACTIONS,
  InputMapper,
  type GamepadSnapshot,
  type InputAction,
  type InputMapperOptions,
  type InputSample,
} from './input/mapper.js';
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
  MAX_TIMER_SECONDS,
  MAX_TIMERS,
  secondsToSteps,
  Timers,
  type TimerApi,
} from './runtime/timers.js';
export {
  DEFAULT_ENTITY_SIZE,
  replay,
  World,
  type EntityState,
  type InputApi,
  CHEAT_NAMES,
  type Cheats,
  type InputLogEntry,
  type Point,
  type ScriptContext,
  type ScriptFn,
  type WorldOptions,
  type WorldState,
} from './runtime/world.js';
export type { SparkTestApi, TestInputRequest, TestState } from './test-api/test-api.js';
export {
  isAllowedAssetUrl,
  resolveAssets,
  type AssetPack,
  type ResolvedSlot,
} from './assets/asset-pack.js';
export {
  DEFAULT_SHAPES,
  PALETTES,
  placeholderFor,
  type Placeholder,
  type PlaceholderShape,
} from './assets/placeholders.js';
export { overlaps, type Body, type BodyShape } from './runtime/collision.js';
export {
  HIT_INVULNERABLE_SECONDS,
  isWinMet,
  loseReason,
  type GameStatus,
  type LoseReason,
  type SceneProgress,
} from './runtime/rules.js';
export {
  COYOTE_STEPS,
  FLYING_DEFAULTS,
  JUMP_BUFFER_STEPS,
  MAX_FALL_SPEED,
  PLATFORMER_DEFAULTS,
} from './runtime/movement.js';
export { hudModel, type HudModel } from './hud/hud-model.js';
export { RESTART_DELAY_STEPS } from './hud/restart-gate.js';
export { GameSession } from './session.js';
export { PATROL_DEFAULT_SPEED } from './runtime/patrol.js';
export { SPAWNER_DEFAULT_MAX, STRAY_MARGIN } from './runtime/world.js';
