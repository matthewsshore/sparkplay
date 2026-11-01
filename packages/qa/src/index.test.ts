import { Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import { DETERMINISM_RULES } from './index.js';

const linter = new Linter();

/** Lints a game snippet with only the determinism rules; returns the messages. */
function lint(code: string): string[] {
  return linter
    .verify(code, [
      {
        languageOptions: {
          ecmaVersion: 2022,
          sourceType: 'module',
          globals: { window: 'readonly', crypto: 'readonly', performance: 'readonly' },
        },
        rules: DETERMINISM_RULES,
      },
    ])
    .map((m) => m.message);
}

describe('determinism lint rules', () => {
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
    expect(messages[0]).toMatch(/Games must be deterministic:/);
    expect(messages.join('\n')).toMatch(hint);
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

  it('does not flag local names that shadow the globals', () => {
    expect(lint('const setTimeout = (f) => f(); setTimeout(() => {});')).toEqual([]);
  });
});
