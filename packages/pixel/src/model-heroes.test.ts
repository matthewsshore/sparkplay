import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAPABILITIES, MODEL_HERO_WORDS } from './prompt.js';

const packs = join(import.meta.dirname, '..', '..', '..', 'assets', 'packs');
const words = new Set<string>();
for (const pack of (
  JSON.parse(readFileSync(join(packs, 'index.json'), 'utf8')) as { packs: string[] }
).packs) {
  const catalog = JSON.parse(readFileSync(join(packs, pack, 'catalog.json'), 'utf8')) as {
    models: { kinds: string[]; words: string[] }[];
  };
  for (const m of catalog.models)
    if (m.kinds.includes('hero') || m.kinds.includes('enemy'))
      for (const w of m.words) words.add(w);
}

describe("Pixel's list of 3D characters", () => {
  it('names only characters the model packs really have', () => {
    for (const hero of MODEL_HERO_WORDS)
      expect(
        hero.split(' ').some((w) => words.has(w)),
        `${hero} has no hero or enemy model`,
      ).toBe(true);
  });

  it('is in what Pixel knows', () => {
    expect(CAPABILITIES).toContain('penguin');
    // Anything else is made for the game (the adult test's Pixel steered away from a hedgehog).
    expect(CAPABILITIES).toContain('made for their game');
    expect(CAPABILITIES).not.toContain('colored shape');
  });
});
