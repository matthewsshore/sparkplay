import { describe, expect, it } from 'vitest';
import { checkSeed, MAX_SEED, Rng } from './rng.js';

const take = (rng: Rng, n: number) => Array.from({ length: n }, () => rng.next());

describe('Rng', () => {
  it('gives the same sequence for the same seed', () => {
    expect(take(new Rng(42), 20)).toEqual(take(new Rng(42), 20));
  });

  it('gives different sequences for different seeds', () => {
    expect(take(new Rng(1), 5)).not.toEqual(take(new Rng(2), 5));
  });

  it('is pinned, so replays from old seeds keep working', () => {
    expect(take(new Rng(12345), 3).map((n) => n.toFixed(8))).toMatchInlineSnapshot(`
      [
        "0.97972827",
        "0.30675226",
        "0.48420542",
      ]
    `);
  });

  it('stays in range', () => {
    const rng = new Rng(MAX_SEED);
    for (let i = 0; i < 1000; i++) {
      const n = rng.next();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
      const r = rng.range(-5, 5);
      expect(r).toBeGreaterThanOrEqual(-5);
      expect(r).toBeLessThan(5);
    }
  });

  it('int() covers both ends', () => {
    const rng = new Rng(3);
    const seen = new Set(Array.from({ length: 500 }, () => rng.int(1, 6)));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it.each([-1, 0.5, MAX_SEED + 1, Number.NaN])('rejects seed %s', (seed) => {
    expect(() => checkSeed(seed)).toThrow(/"seed" must be a whole number/);
  });
});
