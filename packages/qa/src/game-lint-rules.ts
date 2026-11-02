/**
 * ESLint rules for game code. Games must be deterministic: every source of time, randomness
 * and delay comes from the SDK (the script context), so a QA failure replays from a seed and
 * an input log. Used by the repo's ESLint config and, later, by static QA on generated games.
 */
import type { Linter } from 'eslint';

/** Files the game rules apply to. */
export const GAME_FILES = ['games/**/src/**/*.{ts,js}'];

const WHY = 'Games must be deterministic:';

/** Banned name → what to use instead. */
const BANNED_GLOBALS: Readonly<Record<string, string>> = {
  setTimeout: 'use context.timers.after(seconds, callback) instead of setTimeout.',
  setInterval: 'use context.timers.every(seconds, callback) instead of setInterval.',
  clearTimeout: 'use context.timers.cancel(id) instead of clearTimeout.',
  clearInterval: 'use context.timers.cancel(id) instead of clearInterval.',
  setImmediate: 'use context.timers.after(seconds, callback) instead of setImmediate.',
  queueMicrotask: 'run the code directly or use context.timers.after(seconds, callback).',
  requestAnimationFrame:
    'use an "update" hook (runs every game step) instead of requestAnimationFrame.',
  cancelAnimationFrame: 'use an "update" hook instead of requestAnimationFrame.',
  performance: 'use context.time (game seconds) instead of performance.',
};

const BANNED_PROPERTIES: readonly { object: string; property: string; use: string }[] = [
  {
    object: 'Math',
    property: 'random',
    use: 'use context.rng.next() (or rng.range / rng.int) instead of Math.random.',
  },
  { object: 'Date', property: 'now', use: 'use context.time (game seconds) instead of Date.now.' },
  {
    object: 'performance',
    property: 'now',
    use: 'use context.time (game seconds) instead of performance.now.',
  },
  {
    object: 'crypto',
    property: 'getRandomValues',
    use: 'use context.rng instead of crypto.getRandomValues.',
  },
  {
    object: 'crypto',
    property: 'randomUUID',
    use: 'use context.rng instead of crypto.randomUUID.',
  },
  // The same globals reached through window / globalThis / self.
  ...['window', 'globalThis', 'self'].flatMap((object) =>
    Object.entries(BANNED_GLOBALS).map(([property, use]) => ({ object, property, use })),
  ),
];

const TEST_API_MESSAGE =
  'window.__spark is the QA test API. It only exists in test builds; games must never use it.';

/** Rules for game code: determinism, and no use of the test API. */
export const GAME_LINT_RULES: Linter.RulesRecord = {
  'no-restricted-globals': [
    'error',
    ...Object.entries(BANNED_GLOBALS).map(([name, use]) => ({ name, message: `${WHY} ${use}` })),
    { name: '__spark', message: TEST_API_MESSAGE },
  ],
  'no-restricted-properties': [
    'error',
    ...BANNED_PROPERTIES.map(({ object, property, use }) => ({
      object,
      property,
      message: `${WHY} ${use}`,
    })),
    ...['window', 'globalThis', 'self'].map((object) => ({
      object,
      property: '__spark',
      message: TEST_API_MESSAGE,
    })),
  ],
  'no-restricted-syntax': [
    'error',
    {
      selector: "NewExpression[callee.name='Date']",
      message: `${WHY} new Date() reads the real clock. Use context.time (game seconds).`,
    },
    {
      selector:
        "Program > VariableDeclaration[kind!='const'], Program > ExportNamedDeclaration > VariableDeclaration[kind!='const']",
      message:
        'Games must be deterministic: no top-level let/var (it survives play-again and replays). Keep script memory in context.state.',
    },
    {
      selector: "CallExpression[callee.name='Date']",
      message: `${WHY} Date() reads the real clock. Use context.time (game seconds).`,
    },
  ],
};

/** A flat-config entry that applies {@link GAME_LINT_RULES} to game code. */
export const gameLintConfig: Linter.Config = {
  name: 'sparkplay/game-rules',
  files: GAME_FILES,
  rules: GAME_LINT_RULES,
};
