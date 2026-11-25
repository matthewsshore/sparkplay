import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENDLESS_SIZE } from '@sparkplay/spec';
import { impossiblePosition } from './position.js';

describe('an impossible position', () => {
  it('is not a number or far past the biggest world (an endless one is fine)', () => {
    expect(impossiblePosition({ x: NaN, y: 0 })).toBe(true);
    expect(impossiblePosition({ x: 0, y: Infinity })).toBe(true);
    expect(impossiblePosition({ x: 2e6, y: 0 })).toBe(true);
    expect(impossiblePosition({ x: 200_118, y: 201_319 })).toBe(false);
    expect(impossiblePosition({ x: -50, y: 100 })).toBe(false);
  });

  it('uses the same limit inside the page (the browser bot writes it out)', () => {
    const bot = readFileSync(join(import.meta.dirname, 'browser-bot.ts'), 'utf8');
    expect(bot).toContain(
      `const limit = ${(ENDLESS_SIZE * 1.25).toLocaleString('en').replace(/,/g, '_')};`,
    );
  });
});
