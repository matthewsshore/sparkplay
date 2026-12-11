/**
 * Backdrops for 3D side-view games (jumping, running, flying): scenery behind the level so the
 * sky above it isn't empty. The platform sets `display.backdrop` from the kid's place; this file
 * lays out rows of models from the kits (trees, castle towers, palms, pines, floating rocks)
 * between the level and the far hills, plus cloud puffs, planets or stars, deterministically.
 * Look only: nothing here touches the game. `view.ts` loads the models and draws them; a game
 * whose backdrop models are missing simply has no rows.
 *
 * Units here are the 3D scene's (a world pixel is UNIT); the level is the plane z = 0, the
 * ground is y = -height, and things behind the level have negative z.
 */
import { BACKDROP_PIECES, type BackdropScenery, type GameBackdrop } from '@sparkplay/spec';
import { hashString } from '../assets/placeholders.js';

interface Row {
  /** Depth behind the level (negative). */
  z: number;
  /** Model heights, as a share of the level's height. */
  height: [number, number];
  /** Gap between neighbours, as a share of the level's height. */
  gap: [number, number];
  pieces: [ref: string, weight: number][];
  /** Float in the sky (space rocks) instead of standing on the ground. */
  float?: boolean;
  /** Face the camera in a straight line (castle walls), instead of turning at random. */
  face?: boolean;
}

export interface Backdrop {
  rows: Row[];
  clouds: number;
  planets: number;
  stars: boolean;
}

const tree = 'kenney-nature/tree-default';
const pine = 'kenney-nature/tree-pine-default-a';
const palm = 'kenney-nature/tree-palm';
const bush = 'kenney-nature/plant-bush-large';
const rock = 'kenney-nature/rock-large-a';

export const BACKDROPS: Record<GameBackdrop, Backdrop> = {
  forest: {
    rows: [
      { z: -6, height: [0.08, 0.12], gap: [0.12, 0.25], pieces: [[bush, 1]] },
      {
        z: -10,
        height: [0.45, 0.65],
        gap: [0.12, 0.22],
        pieces: [
          [tree, 3],
          [pine, 2],
        ],
      },
      {
        z: -22,
        height: [0.6, 0.85],
        gap: [0.15, 0.3],
        pieces: [
          [pine, 3],
          [tree, 1],
        ],
      },
    ],
    clouds: 5,
    planets: 0,
    stars: false,
  },
  jungle: {
    rows: [
      { z: -6, height: [0.1, 0.15], gap: [0.1, 0.2], pieces: [[bush, 1]] },
      {
        z: -10,
        height: [0.45, 0.65],
        gap: [0.14, 0.24],
        pieces: [
          [palm, 3],
          [tree, 1],
        ],
      },
      {
        z: -22,
        height: [0.6, 0.85],
        gap: [0.16, 0.3],
        pieces: [
          [tree, 2],
          [palm, 2],
        ],
      },
    ],
    clouds: 4,
    planets: 0,
    stars: false,
  },
  castle: {
    rows: [
      {
        z: -20,
        height: [0.22, 0.26],
        gap: [0, 0.01],
        pieces: [
          ['kenney-castle/wall', 5],
          ['kenney-castle/tower-square', 1],
        ],
        face: true,
      },
      {
        z: -30,
        height: [0.5, 0.7],
        gap: [0.35, 0.6],
        pieces: [
          ['kenney-castle/tower-square', 3],
          ['kenney-castle/tree-large', 1],
        ],
      },
    ],
    clouds: 5,
    planets: 0,
    stars: false,
  },
  snow: {
    rows: [
      { z: -6, height: [0.06, 0.1], gap: [0.3, 0.6], pieces: [[rock, 1]] },
      { z: -10, height: [0.4, 0.6], gap: [0.12, 0.24], pieces: [[pine, 1]] },
      { z: -22, height: [0.55, 0.8], gap: [0.14, 0.28], pieces: [[pine, 1]] },
    ],
    clouds: 3,
    planets: 0,
    stars: false,
  },
  beach: {
    rows: [
      { z: -6, height: [0.06, 0.1], gap: [0.4, 0.8], pieces: [[rock, 1]] },
      { z: -10, height: [0.4, 0.6], gap: [0.3, 0.55], pieces: [[palm, 1]] },
    ],
    clouds: 6,
    planets: 0,
    stars: false,
  },
  space: {
    rows: [
      {
        z: -14,
        height: [0.08, 0.16],
        gap: [0.3, 0.6],
        pieces: [
          ['kenney-space/meteor', 3],
          ['kenney-space/rock-crystals', 1],
        ],
        float: true,
      },
    ],
    clouds: 0,
    planets: 3,
    stars: true,
  },
  meadow: {
    rows: [
      { z: -6, height: [0.08, 0.12], gap: [0.25, 0.5], pieces: [[bush, 1]] },
      { z: -12, height: [0.35, 0.5], gap: [0.3, 0.6], pieces: [[tree, 1]] },
    ],
    clouds: 6,
    planets: 0,
    stars: false,
  },
  sky: { rows: [], clouds: 10, planets: 0, stars: false },
};

export type BackdropItem =
  | { kind: 'model'; ref: string; x: number; y: number; z: number; height: number; turn: number }
  | { kind: 'cloud'; x: number; y: number; z: number; size: number }
  | { kind: 'planet'; x: number; y: number; z: number; size: number; color: string; ring: boolean };

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (rand: () => number, [lo, hi]: [number, number]) => lo + rand() * (hi - lo);

function pick(rand: () => number, list: [string, number][]): string {
  const total = list.reduce((n, [, w]) => n + w, 0);
  let r = rand() * total;
  for (const [ref, w] of list) {
    r -= w;
    if (r < 0) return ref;
  }
  return list[list.length - 1]![0];
}

const PLANET_COLORS = ['#f4a259', '#8ecae6', '#e76f51', '#c77dff', '#90be6d'];

/**
 * Rows from the place's own models (`display.scenery`): small things in a low row just behind
 * the level, then medium ones, then large ones, and the large ones (or else the medium) again
 * far back and taller. A kind of size that's missing leaves its row out.
 */
export function sceneryRows(scenery: readonly BackdropScenery[]): Row[] {
  const of = (size: BackdropScenery['size']): [string, number][] =>
    scenery.filter((s) => s.size === size).map((s) => [s.model, 1]);
  const small = of('small');
  const medium = of('medium');
  const large = of('large');
  const rows: Row[] = [];
  if (small.length) rows.push({ z: -6, height: [0.08, 0.13], gap: [0.12, 0.25], pieces: small });
  // A height is the model's, as a share of the view: a medium rock drawn as tall as a palm
  // becomes a cliff (seen in a desert, 2026-12-10), so each size keeps to its own row.
  if (medium.length) rows.push({ z: -8, height: [0.14, 0.24], gap: [0.12, 0.24], pieces: medium });
  if (large.length) {
    rows.push({ z: -11, height: [0.3, 0.5], gap: [0.14, 0.26], pieces: large });
    rows.push({ z: -22, height: [0.45, 0.7], gap: [0.16, 0.3], pieces: large });
  } else if (medium.length)
    rows.push({ z: -22, height: [0.2, 0.32], gap: [0.16, 0.3], pieces: medium });
  return rows;
}

/** A backdrop with its rows from the place's own models when it has them. */
function backdropOf(id: GameBackdrop, scenery?: readonly BackdropScenery[]): Backdrop {
  const def = BACKDROPS[id];
  return scenery?.length ? { ...def, rows: sceneryRows(scenery) } : def;
}

/** Every model ref a backdrop's layout uses (BACKDROP_PIECES, or the place's own models). */
export function backdropRefs(id: GameBackdrop, scenery?: readonly BackdropScenery[]): string[] {
  return [...new Set(backdropOf(id, scenery).rows.flatMap((r) => r.pieces.map(([ref]) => ref)))];
}

export { BACKDROP_PIECES };

/**
 * The backdrop for a level `width` x `height` (scene units): the same seed always gives the
 * same scenery. Rows run past both ends of the level so scrolling never reaches their edge.
 * Sizes are a share of `shown`, the height the camera shows (less than the level's when a
 * side view zooms in on the action), so a piece looks the same size on screen in every level.
 */
export function layoutBackdrop(
  id: GameBackdrop,
  width: number,
  height: number,
  seed: string,
  scenery?: readonly BackdropScenery[],
  shown: number = height,
): BackdropItem[] {
  const def = backdropOf(id, scenery);
  const rand = seeded(hashString(`backdrop:${id}:${seed}`));
  const items: BackdropItem[] = [];
  const ground = -height;
  for (const row of def.rows) {
    // Farther rows reach further to the sides: perspective shows more of them.
    const reach = shown * 0.6 + Math.abs(row.z) * 0.6;
    for (let x = -reach; x < width + reach;) {
      const h = between(rand, row.height) * shown;
      const y = row.float ? ground + shown * between(rand, [0.45, 0.9]) : ground;
      items.push({
        kind: 'model',
        ref: pick(rand, row.pieces),
        x,
        y,
        z: row.face ? row.z : row.z + (rand() - 0.5) * 1.5,
        height: h,
        turn: row.face ? 0 : rand() * Math.PI * 2,
      });
      // Pieces that face the camera sit edge to edge (their width is about 0.76 of their height).
      x += (row.face ? h * 0.76 : h * 0.6) + between(rand, row.gap) * shown;
    }
  }
  for (let i = 0; i < def.clouds; i++)
    items.push({
      kind: 'cloud',
      x: -shown * 0.5 + rand() * (width + shown),
      y: ground + shown * between(rand, [0.62, 0.95]),
      z: -16 - rand() * 18,
      size: shown * between(rand, [0.05, 0.09]),
    });
  for (let i = 0; i < def.planets; i++)
    items.push({
      kind: 'planet',
      x: rand() * width,
      y: ground + shown * between(rand, [0.55, 0.9]),
      z: -40 - rand() * 20,
      size: shown * between(rand, [0.08, 0.16]),
      color: PLANET_COLORS[Math.floor(rand() * PLANET_COLORS.length)]!,
      ring: rand() < 0.4,
    });
  return items;
}
