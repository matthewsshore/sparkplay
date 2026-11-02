/**
 * Seeded random numbers (mulberry32). The same seed always gives the same sequence, so a
 * game run can be replayed from its seed. Game code uses this instead of `Math.random`.
 */
export const MAX_SEED = 0xffff_ffff;

/** Throws a readable error unless `seed` is a whole number from 0 to {@link MAX_SEED}. */
export function checkSeed(seed: number): number {
  if (!Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) {
    throw new Error(
      `"seed" must be a whole number between 0 and ${MAX_SEED}, got ${String(seed)}.`,
    );
  }
  return seed;
}

export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = checkSeed(seed);
  }

  /** A number from 0 (inclusive) to 1 (exclusive). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  }

  /** A number from `min` (inclusive) to `max` (exclusive). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** A whole number from `min` to `max`, both inclusive. */
  int(min: number, max: number): number {
    return Math.floor(this.range(Math.ceil(min), Math.floor(max) + 1));
  }
}
