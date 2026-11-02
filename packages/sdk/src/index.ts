/**
 * `@sparkplay/sdk`: the browser SDK games import (`createGame` and everything headless).
 * In Node, import `@sparkplay/sdk/headless` instead: it doesn't load Phaser.
 */
export * from './headless.js';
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
export { BUTTON_RADIUS, buttonAt, buttonLayout, type ScreenButton } from './input/buttons.js';
