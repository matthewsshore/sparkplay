import { Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import { GAME_LINT_RULES } from './index.js';

const linter = new Linter();

/** Lints a game snippet with only the determinism rules; returns the messages. */
function lint(code: string): string[] {
  return linter
    .verify(code, [
      {
        languageOptions: {
          ecmaVersion: 2022,
          sourceType: 'module',
          globals: {
            window: 'readonly',
            crypto: 'readonly',
            performance: 'readonly',
            document: 'readonly',
            localStorage: 'readonly',
          },
        },
        rules: GAME_LINT_RULES,
      },
    ])
    .map((m) => m.message);
}

describe('game lint rules', () => {
  it.each([
    ['Math.random()', /context\.rng\.next\(\)/],
    ['const { random } = Math;', /context\.rng/],
    ['Date.now()', /context\.time/],
    ['new Date()', /new Date\(\) reads the real clock/],
    ['Date()', /Date\(\) reads the real clock/],
    ['performance.now()', /context\.time/],
    ['setTimeout(() => {}, 100)', /context\.timers\.after/],
    ['setInterval(() => {}, 100)', /context\.timers\.every/],
    ['clearTimeout(1)', /context\.timers\.cancel/],
    ['window.setTimeout(() => {}, 100)', /context\.timers\.after/],
    ['globalThis.setInterval(() => {}, 1)', /context\.timers\.every/],
    ['requestAnimationFrame(() => {})', /"update" hook/],
    ['crypto.getRandomValues(new Uint8Array(4))', /context\.rng/],
  ])('bans %s and says what to use instead', (code, hint) => {
    const messages = lint(code);
    expect(messages.length).toBeGreaterThan(0);
    expect(messages.join('\n')).toMatch(/Games must be deterministic:/);
    expect(messages.join('\n')).toMatch(hint);
  });

  it('bans top-level let/var (script memory goes in context.state)', () => {
    expect(lint('let streak = 0;').join('\n')).toMatch(/context\.state/);
    expect(lint('export var count = 1;').join('\n')).toMatch(/context\.state/);
    expect(lint('export function f() { let x = 1; return x; }')).toEqual([]);
  });

  it.each([
    ['const M = Math; M.random();', /don't copy Math/],
    ["import x from 'lodash';", /Import only from "@sparkplay\/sdk"/],
    ["import('./x.js');", /No dynamic import/],
    ['document.body.innerHTML = "";', /locked down/],
    ['localStorage.setItem("a", "b");', /locked down/],
    ['eval("1");', /locked down/],
    ['new Function("return 1");', /locked down/],
  ])('locks down %s', (code, hint) => {
    expect(lint(code).join('\n')).toMatch(hint);
  });

  it('allows SDK and local imports', () => {
    const code =
      "import { createGame } from '@sparkplay/sdk';\nimport m from './manifest.json';\nimport s from '../shared/x.js';\nexport { createGame, m, s };";
    expect(lint(code)).toEqual([]);
  });

  it('allows the SDK equivalents', () => {
    const code = `
      export function onStart(context) {
        const x = context.rng.range(0, 720);
        context.timers.after(1, (c) => c.spawn('star', x, c.time * 10));
        const now = context.time;
        return Math.floor(now) + Math.max(1, 2);
      }
    `;
    expect(lint(code)).toEqual([]);
  });

  it.each(['window.__spark.getState()', '__spark.step(1)', 'globalThis.__spark'])(
    'bans the test API in game code: %s',
    (code) => {
      expect(lint(code).join('\n')).toMatch(/window\.__spark is the QA test API/);
    },
  );

  it('does not flag local names that shadow the globals', () => {
    expect(lint('const setTimeout = (f) => f(); setTimeout(() => {});')).toEqual([]);
  });
});
