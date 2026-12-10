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

  it('checks promise checks against the design', () => {
    const d = example();
    expect(validateGameDesign(d).ok).toBe(true);
    const withCheck = (check: unknown, kind = 'rule') => ({
      ...d,
      promises: [...d.promises, { kind, text: 'A promise.', check }],
    });
    const errors = (check: unknown, kind?: string) => {
      const r = validateGameDesign(withCheck(check, kind));
      return r.ok ? [] : r.errors;
    };
    expect(errors({ type: 'collect', thing: 'star', points: 1 })).toEqual([]);
    expect(errors({ type: 'touch', thing: 'bird', effect: 'slowed' })).toEqual([]);
    expect(errors({ type: 'follows', thing: 'bird' })).toEqual([]);
    expect(errors({ type: 'outrun', thing: 'bird' })).toEqual([]);
    expect(errors({ type: 'outrun', thing: 'star' }).join()).toMatch(/can't name "star"/);
    expect(errors({ type: 'collect', thing: 'moon' }).join()).toMatch(/"moon" is not one/);
    expect(errors({ type: 'touch', thing: 'tree', effect: 'lose-life' }).join()).toMatch(
      /can't name "tree", a scenery/,
    );
    expect(errors({ type: 'collect', thing: 'bird' }).join()).toMatch(/can't name "bird"/);
    // Stomping is for side-view jumping games; this dragon flies top-down.
    expect(errors({ type: 'stomp', thing: 'bird' }).join()).toMatch(/side-view/);
    expect(errors({ type: 'levels-harder' }).join()).toMatch(/only one level/);
    expect(errors({ type: 'win' }).join()).toMatch(/win promise/);
    expect(errors({ type: 'win' }, 'win')).toEqual([]);
    expect(errors({ type: 'teleport' }).join()).toMatch(/type/i);
    // Old designs (no checks) still read.
    const old = { ...d, promises: d.promises.map(({ kind, text }) => ({ kind, text })) };
    expect(validateGameDesign(old).ok).toBe(true);
  });
});
