/** Picking a model's animation from how its entity moves (3D games). */

/** Which animation fits how an entity moves (names used by Kenney's characters). */
export function clipFor(
  vx: number,
  vy: number,
  available: ReadonlySet<string>,
): string | undefined {
  const pick = (...names: string[]) => names.find((n) => available.has(n));
  if (vy < -60) return pick('jump', 'fall', 'walk', 'run', 'idle');
  if (vy > 120) return pick('fall', 'jump', 'idle');
  if (Math.abs(vx) > 220) return pick('sprint', 'run', 'walk', 'idle');
  if (Math.abs(vx) > 20) return pick('walk', 'run', 'idle');
  return pick('idle', 'static');
}
