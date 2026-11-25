import { ENDLESS_SIZE } from '@sparkplay/spec';

/**
 * True when a position can't happen in any game: not a number, or far past the biggest world a
 * game can have (an endless world is ENDLESS_SIZE across). A runaway hero, a broken physics step.
 */
export function impossiblePosition(p: { x: number; y: number }): boolean {
  const limit = ENDLESS_SIZE * 1.25;
  return (
    !Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > limit || Math.abs(p.y) > limit
  );
}
