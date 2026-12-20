export { GAME_FILES, GAME_LINT_RULES, gameLintConfig } from './game-lint-rules.js';
export { winWithCheats, type BotResult } from './bots/cheat-bot.js';
export { checkManifest } from './manifest-check.js';
export { passes, type QaFailure, type QaLayer, type QaReport, type Severity } from './report.js';
export { LAYER_ORDER, runQa, type RunOptions } from './run.js';
export { qaBuildDir, reusableBuild, sourceHash } from './build-reuse.js';
export type { Layer, LayerResult, QaContext } from './layers/layer.js';
export { allLayers } from './layers/index.js';
export {
  BUNDLE_LIMIT_KB,
  buildGame,
  checkTemplate,
  lintGame,
  staticLayer,
  typecheckGame,
  typecheckGameAsync,
} from './layers/static.js';
export { loadScenarios, parseScenario } from './scenarios/load.js';
export {
  levelSizes,
  levelsHarder,
  loadPromises,
  PROMISES_FILE,
  promiseRunInput,
  savePromises,
  type CheckedPromise,
  type PromiseResult,
} from './scenarios/promises.js';
export type { Scenario, Step } from './scenarios/schema.js';
export {
  gameFacts,
  MAX_SCENARIOS,
  MIN_SCENARIOS,
  parseScenarioAnswer,
  saveSpecScenarios,
  scenarioRequestText,
  scenariosStillValid,
  scenarioWriterSystemPrompt,
  writeScenarios,
  type TextModel,
  type WriteScenariosResult,
} from './scenarios/writer.js';
export {
  judgeSpecMatch,
  loadCheckpoints,
  LOOKS_ROLE,
  SPEC_MATCH_ROLE,
  type CheckpointImage,
  type ContentBlock,
  type JudgeResult,
  type LooksVerdict,
  type VisionModel,
} from './spec-match/judge.js';
export { staticFairness } from './fairness/static-fairness.js';
export { recordClip, type ClipOptions } from './clip.js';
export { checkShipped, type ShippedCheck } from './shipped.js';
export { openGame, type GameSession as OpenGame } from './browser-session.js';
