import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The `@theme` tokens from globals.css. */
const css = readFileSync(join(import.meta.dirname, 'app/globals.css'), 'utf8');
const theme = /@theme\s*{([\s\S]*?)\n}/.exec(css)?.[1] ?? '';
const tokens = Object.fromEntries(
  [...theme.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
);
const color = (name: string) => {
  const value = tokens[`color-${name}`];
  if (!value) throw new Error(`No color token "${name}"`);
  return value;
};

/** WCAG relative luminance and contrast ratio of two #rrggbb colors. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
const rem = (v: string | undefined) => Number(/^([\d.]+)rem$/.exec(v ?? '')?.[1] ?? NaN) * 16;

describe('design tokens', () => {
  it('every color is a #rrggbb hex', () => {
    const colors = Object.entries(tokens).filter(([k]) => k.startsWith('color-'));
    expect(colors.length).toBeGreaterThan(5);
    for (const [, v] of colors) expect(v).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it.each([
    ['ink', 'night'],
    ['ink', 'surface'],
    ['ink', 'surface-raised'],
    ['ink-muted', 'night'],
    ['ink-muted', 'surface'],
    ['on-spark', 'spark'],
    ['on-sky', 'sky'],
    ['spark', 'night'],
    ['focus', 'night'],
    ['ink-muted', 'surface-raised'],
    ['chip-ink', 'chip'],
    ['mint', 'mint-bg'],
    ['amber', 'amber-bg'],
    ['sky-soft', 'night'],
    ['gu-ink', 'gu-bg'],
    ['gu-ink', 'gu-card'],
    ['gu-muted', 'gu-card'],
    ['gu-muted', 'gu-soft'],
    ['gu-card', 'gu-blue'],
    ['gu-on-orange', 'gu-orange'],
    ['gu-green', 'gu-green-bg'],
    ['gu-amber', 'gu-amber-bg'],
    ['gu-blue', 'gu-card'],
    ['gu-card', 'gu-side'],
  ])('%s on %s has at least 4.5:1 contrast', (fg, bg) => {
    expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it('touch targets: 56px for main actions, never under 44px', () => {
    expect(rem(tokens['spacing-target'])).toBeGreaterThanOrEqual(56);
    expect(rem(tokens['spacing-target-lg'])).toBeGreaterThan(rem(tokens['spacing-target']));
    expect(rem(tokens['spacing-target-sm'])).toBeGreaterThanOrEqual(44);
  });

  it('body text is at least 16px', () => {
    expect(rem(tokens['text-base'])).toBeGreaterThanOrEqual(16);
  });
});
