/**
 * `@sparkplay/sdk/headless`: everything that runs without a browser (no Phaser, no DOM).
 * Use it in Node: unit tests of games, QA bots, replays. Games in the browser use
 * `@sparkplay/sdk`, which includes all of this plus `createGame`.
 */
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
export type {
  DrawnAnimation,
  DrawnBox,
  ScreenshotOptions,
  SparkTestApi,
  TestInputRequest,
  TestState,
} from './test-api/test-api.js';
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
  type PeekEndReason,
  type SceneProgress,
} from './runtime/rules.js';
export {
  COYOTE_STEPS,
  FLYING_DEFAULTS,
  JUMP_BUFFER_STEPS,
  MAX_FALL_SPEED,
  PLATFORMER_DEFAULTS,
  AUTO_RUNNER_DEFAULTS,
  TAP_TO_MOVE_DEFAULTS,
  TOP_DOWN_DEFAULTS,
} from './runtime/movement.js';
export { hudModel, type HudModel } from './hud/hud-model.js';
export { RESTART_DELAY_STEPS } from './hud/restart-gate.js';
export { GameSession } from './session.js';
export { PATROL_DEFAULT_SPEED } from './runtime/patrol.js';
export {
  BLASTER_DEFAULT_EVERY,
  BLASTER_DEFAULT_SPEED,
  CAMERA_EASE,
  SPAWNER_DEFAULT_MAX,
  STOMP_BOUNCE,
  STRAY_MARGIN,
} from './runtime/world.js';
export {
  generate,
  GENERATE_TOP_MARGIN,
  jumpProfile,
  type JumpProfile,
  type Placement,
} from './runtime/generate.js';
export {
  CHASE_DEFAULT_SPEED,
  SHOOT_DEFAULT_SPEED,
  WAVES_DEFAULT_EVERY,
  WAVES_DEFAULT_PAUSE,
  WAVES_MAX_ALIVE,
} from './runtime/enemies.js';
export {
  JUMP_BOOST,
  MAGNET_RANGE,
  MAX_LIVES,
  POWER_UP_DEFAULT_SECONDS,
  SPEED_BOOST,
  type TimedEffect,
} from './runtime/powerups.js';
export { MESSAGE_SECONDS, SNEAK_PEEK_SECONDS, type WorldEvents } from './runtime/world.js';
export {
  ErrorReporter,
  MAX_ERRORS,
  REPORT_LOG_ENTRIES,
  type ErrorReport,
  type ErrorSource,
  type GameInfo,
} from './error-report.js';
export {
  GAME_CSP,
  installLockdown,
  isAllowedUrl,
  LOCKDOWN_MESSAGE,
  type LockdownTarget,
} from './lockdown.js';
export {
  DEFAULT_MAX_SLOPE,
  GroundWalker,
  groundPhysicsLoaded,
  loadGroundPhysics,
  needsGroundPhysics,
} from './runtime/ground.js';
export {
  aroundPoint,
  gridPoint,
  groundFit,
  groundHeight,
  landArea,
  landHeight,
  regionAt,
  REGIONS,
  endlessHeight,
  topOfGround,
  type Area,
  type ModelBounds,
  type SceneSize,
} from './runtime/ground-shape.js';
export { insideScenery } from './runtime/scatter.js';
export { flatPatch } from './runtime/drawn-size.js';
