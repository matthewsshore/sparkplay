export {
  buildRequest,
  coderSystemPrompt,
  generateGame,
  type CoderOptions,
  type CoderResult,
} from './coder.js';
export { loadManual, repoRoot } from './manual.js';
export {
  addUsage,
  AnthropicModelClient,
  costOf,
  DEFAULT_MODEL,
  emptyUsage,
  FakeModelClient,
  ModelRefusalError,
  PRICES,
  trackCost,
  type ModelClient,
  type ContentBlock,
  type ModelMessage,
  type ModelRequest,
  type ModelResponse,
  type Usage,
} from '@sparkplay/model';
export {
  buildRequestText,
  fixRequestText,
  MAX_QA_FAILURES,
  parseAnswer,
  qaFixRequestText,
  type BuildMode,
  type ParsedAnswer,
} from './prompt.js';
export { gameId, writeGame, type WrittenGame } from './writer.js';
export {
  lastAnswer,
  loadAttemptCode,
  rewriteAttempt,
  saveAttemptCode,
  type AttemptCode,
  type AttemptWrite,
} from './attempt-code.js';
export {
  defaultSandbox,
  NetnsSandbox,
  ProcessSandbox,
  sandboxEnv,
  type Sandbox,
  type SandboxResult,
  type SandboxRunOptions,
} from './sandbox.js';
export {
  BUILD_NICENESS,
  lowPriority,
  workerAgent,
  type WorkerAgent,
  type WorkerAgentOptions,
  type WorkerModel,
} from './worker.js';
export {
  qaCommand,
  runQaInSandbox,
  type SandboxQaOptions,
  type SandboxQaResult,
} from './run-qa.js';
export {
  buildGameFromSpec,
  sandboxQaRunner,
  type AttemptLog,
  type BuildArt,
  type BuildOptions,
  type BuildResult,
  type QaRunner,
  type TimelineEvent,
} from './build-loop.js';
export {
  checkEdit,
  editGame,
  editRequestText,
  lockedChanges,
  lockedCore,
  MAX_EDIT_OPS,
  parseEditAnswer,
  type EditAttemptLog,
  type EditOptions,
  type EditResult,
  type LaunchedGame,
  type ParsedEdit,
} from './edit.js';
export { applyPatch, parsePointer, validatePatch, type PatchOp } from '@sparkplay/spec';
export {
  classifierRequestText,
  classifyEditRequest,
  CLASSIFIER_ROLE,
  type RequestCategory,
  type RequestClassification,
} from './classifier.js';
export { draftSpec, DRAFTER_ROLE, type DraftResult } from './drafter.js';
export {
  directGame,
  directorSystem,
  DIRECTOR_ROLE,
  engineSummary,
  type DirectorAnswer,
  type DirectorQuestion,
  type DirectorResult,
  type DirectOptions,
} from './director.js';
export {
  deliveredScores,
  loadIdeas,
  resultsMarkdown,
  runBenchmark,
  runIdea,
  STAGES,
  summarize,
  type BenchOptions,
  type BenchSummary,
  type DeliveredScores,
  type Idea,
  type IdeaResult,
  type Outcome,
  type Stage,
  type StageResult,
} from './bench.js';
export {
  attachModels,
  STAND_INS,
  withoutShapes,
  loadLibrary,
  MADE_PACK,
  MODEL_KINDS,
  type MadeModel,
  type ModelKind,
} from './models.js';
export {
  attachSprites,
  cutOutSprite,
  HERO_SPRITE_FILE,
  makeSprite,
  SPRITE_SIZE,
} from './sprites.js';
export { buildWorld, pickArt, worldMissingArt } from './world-build.js';
export { checkWorld, checkWorlds, generatedModel, resolveThing } from './worlds.js';
export { devPictureProvider, pictureViews, pictureWorld } from './world-pictures.js';
export { makeCharacter, type MadeCharacter, type MakeCharacterOptions } from './characters.js';
export {
  LUDO_API,
  LUDO_CREDITS,
  ludoCredits,
  LUDO_PRESETS,
  makeLudoModel,
  type LudoQuality,
  type MakeLudoOptions,
} from './ludo.js';
export {
  drawWorldArt,
  lookFromPicture,
  withLook,
  type LookFromPicture,
  DIORAMA_PROMPT,
  dioramaPrompt,
  makeLand,
  shrinkLand,
  makeWorldThings,
  packsHave,
  packsFit,
  EXPANSE_KINDS,
  MAX_WORLD_THINGS,
  MAX_PIECES,
  piecePrompt,
  WORLD_KINDS,
  THING_SIZES,
  THING_TRIANGLES,
  type ThingSize,
  pictureColors,
  readWorldLook,
  readyWorldLook,
  THING_KINDS,
  worldLibraryModels,
  worldThingsNote,
  type MadeThing,
  type WorldArt,
  type WorldColors,
  type WorldPiece,
  type WorldLook,
  type WorldThing,
} from './world-look.js';
export { withLayout, type WorldPlan } from './world-layout.js';
export {
  addToLibrary,
  beforeDeadline,
  fakeMakers,
  fromWorldLibrary,
  makeMoving,
  makeOnePiece,
  makePiecesInTime,
  MOVING_ROLES,
  PATH_DEADLINE_MS,
  PIECE_ROLES,
  pieceMoves,
  drawUntilChecked,
  readLibraryIndex,
  shareChecked,
  type MadeFile,
  type MovingFile,
  type PathMakers,
  type PathOutcome,
  type PathStep,
  type PieceIdea,
  type PieceRole,
  type PictureVerdict,
  type WorldLibrary,
} from './made-path.js';
export { guessMotion, readBodyPlan, type BodyPlan } from './body-plan.js';
export {
  fakeBenchSteps,
  loadMadeIdeas,
  madeBenchPlan,
  parseMadeBenchOptions,
  runMadeBench,
  type BenchSteps,
  type MadeBenchRun,
} from './made-bench.js';
export { bakeGround, bakeLand, GROUND_COLUMNS } from './ground-bake.js';
export { landSurface, type LandSurface, type SurfaceKind } from './land-surface.js';
export { writeFixtureLand } from './land-fixture.js';
export {
  LAND_FILE,
  LAND_SLOT,
  prepareLand,
  startOnLand,
  walkableArea,
  withGround,
  expanse,
  EXPANSE,
  LAND_WIDTH,
  SCENERY_SIZES,
  type PreparedLand,
  type SceneryThing,
} from './ground-layout.js';
export { gamePicture, judgePictureMatch, type PictureMatch } from './picture-match.js';
export { cutSheet, SHEET_SIZE, sheetPrompt } from './thing-sheet.js';
export { petWords, withPet } from './pet.js';
export {
  buildFromTemplate,
  FLAT_TEMPLATES,
  TEMPLATES,
  templateGame,
  type TemplateResult,
} from './template.js';
export { checkShipped, type ShippedCheck } from '@sparkplay/qa';
