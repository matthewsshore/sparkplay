/** The world player's plain rules (no drawing): sizes, colors, levels. */
import type { World } from '@sparkplay/spec';

export type Role =
  | 'player'
  | 'pet'
  | 'scenery'
  | 'landmark'
  | 'prop'
  | 'edge'
  | 'home'
  | 'pickup'
  | 'furniture'
  | 'ground';

/** How big each kind of thing is drawn (m): characters by their height, everything else by its largest side. */
export const HEIGHTS: Readonly<Record<Role, number>> = {
  player: 1.7,
  pet: 0.9,
  scenery: 3.2,
  landmark: 3,
  prop: 1.3,
  edge: 11,
  home: 7,
  pickup: 0.6,
  furniture: 1.4,
  ground: 0,
};

/**
 * Sizes by what a thing is, for scenery and props (m, largest side): a starfish is small, a
 * coral or a tree tall. Matched on the thing's words; anything else keeps its role's size.
 */
const SIZES: [RegExp, number][] = [
  [/\b(grass|clover|moss|sprout)\b/, 0.6],
  [
    /\b(starfish|shell|seashell|pebble|flower|mushroom|pearl|bubble|candy|gumdrop|snowball|egg|fossil|acorn|lantern)\b/,
    1.1,
  ],
  [/\b(bush|fern|seaweed|rock|stone|crate|barrel|chest|bench|sled|snowman|vegetable|log)\b/, 1.7],
  [/\b(tree|kelp|coral|palm|lollipop|cane|cactus|crystal|lamp post|pillar|statue)\b/, 3.2],
];

/** How big to draw a thing: its own size if known, else its role's. */
export function thingHeight(thing: string, role: Role): number {
  if (role === 'scenery' || role === 'prop') {
    const size = SIZES.find(([re]) => re.test(thing))?.[1];
    if (size !== undefined) return /\b(giant|big|tall)\b/.test(thing) ? size * 1.8 : size;
  }
  return HEIGHTS[role];
}

const GROUNDS: [RegExp, string][] = [
  [/pink/, '#f7b7d2'],
  [/snow|cloud/, '#f4f8ff'],
  [/ice/, '#cfeefc'],
  [/sand|beach/, '#f1dca4'],
  [/moon|metal|floor|stone|rock/, '#b9bccb'],
  [/water|sea/, '#6cc6e8'],
  [/grass|meadow|forest|jungle/, '#7fcf7a'],
];

/** The color of a land's ground, from its word. */
export function groundColor(ground: string): string {
  return GROUNDS.find(([re]) => re.test(ground))?.[1] ?? '#8fd47e';
}

/** A soft, steady color for a thing with no model (the same thing always gets the same one). */
export function placeholderColor(thing: string): string {
  let h = 0;
  for (const c of thing) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360}, 55%, 68%)`;
}

/** XP needed for a level, as in Tyler's game: 50 to reach level 2, then 25 more each level. */
export function xpAt(level: number): number {
  const n = Math.max(0, level - 1);
  return 50 * n + (25 * n * (n - 1)) / 2;
}

/**
 * With `land`: the level that land opens at. With `xp`: the level that much XP reaches.
 */
export function levelFor(world: World, land?: string, xp = 0): number {
  if (land !== undefined) return world.lands.find((l) => l.id === land)?.opensAtLevel ?? 1;
  let level = 1;
  while (level < 50 && xp >= xpAt(level + 1)) level++;
  return level;
}
