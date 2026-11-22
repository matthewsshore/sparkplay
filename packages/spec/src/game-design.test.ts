import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateGameDesign, type GameDesign } from './game-design.js';

const example = (): GameDesign =>
  JSON.parse(
    readFileSync(join(import.meta.dirname, '../examples/designs/star-dragon.json'), 'utf8'),
  ) as GameDesign;

describe('game design', () => {
  it('accepts the example design and fills defaults', () => {
    const result = validateGameDesign(example());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.things[0]!.behavior).toBe('still');
  });

  it('rejects bad shapes with readable errors', () => {
    const bad = { ...example(), hero: { ...example().hero, id: 'Purple Dragon' } };
    const result = validateGameDesign(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(' ')).toMatch(/hero\.id.*kebab-case/);
  });

  it('finds a design that disagrees with itself', () => {
    const d = example();
    d.rules.win = { type: 'collect', target: 'moon', count: 5 };
    d.things.push({ ...d.things[0]! });
    d.levels[0]!.counts.rainbow = 2;
    d.promises = d.promises.filter((p) => p.kind !== 'win');
    const result = validateGameDesign(d);
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.errors).toEqual([
        'things: "star" is defined twice.',
        'rules.win: "moon" is not one of the things.',
        'levels[0].counts: "rainbow" is not one of the things.',
        'promises: add one that says how you win.',
      ]);
  });
});
