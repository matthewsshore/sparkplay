/**
 * The world around a flat walk-around game (`display.look.layout`, set by the platform from the
 * kid's picture): hills, cliffs, a river, the sea or a drop to the clouds where plain walls used
 * to stand, a path winding through the play area, and the picture's key things in their places.
 *
 * This file is the shape (plain numbers, so it can be tested without WebGL); `surround-draw.ts`
 * draws it. The land outside is a skirt: rings around the play area, each a set distance further
 * out, so a cliff is a clean step and not a jagged one. Look only: the play area stays flat, the
 * scene's own bounds still stop the hero, and the same scene always gets the same world.
 */
import type { LayoutSide, WorldLayout } from '@sparkplay/spec';
import { hashString } from '../assets/placeholders.js';

export interface SceneShape {
  width: number;
  height: number;
}

/** How far each ring of the skirt is from the play area (world pixels). */
export const RINGS = [
  0, 28, 60, 110, 170, 300, 320, 440, 560, 580, 780, 900, 930, 1200, 1700, 2400,
] as const;
/** How far the land goes past the play area (world pixels). */
export const REACH = RINGS[RINGS.length - 1]!;
/** The water's surface, and the clouds below a drop (world pixels; the floor is 0). */
export const WATER_LEVEL = -10;
export const CLOUD_LEVEL = -420;
/** About how far apart the skirt's points are along the play area's edge (world pixels). */
const ALONG = 70;
const CORNER_STEPS = 7;

/** Each kind of side's height at each of `RINGS`: `[distance, height]`, straight lines between. */
const PROFILES: Record<LayoutSide | 'near', readonly (readonly [number, number])[]> = {
  // The near side is behind the hero, under the camera: a low bank, never in the way.
  near: [
    [0, 0],
    [28, 10],
    [110, 14],
    [REACH, 0],
  ],
  hills: [
    [0, 0],
    [28, 12],
    [170, 24],
    [560, 80],
    [900, 130],
    [1700, 260],
    [REACH, 300],
  ],
  cliffs: [
    [0, 0],
    [28, 10],
    [110, 16],
    [170, 84],
    [300, 90],
    [320, 165],
    [560, 175],
    [580, 255],
    [900, 270],
    [930, 340],
    [REACH, 400],
  ],
  river: [
    [0, 0],
    [28, 4],
    [60, -34],
    [440, -34],
    [560, 40],
    [580, 135],
    [900, 150],
    [930, 245],
    [REACH, 330],
  ],
  water: [
    [0, 0],
    [60, -2],
    [170, -36],
    [REACH, -60],
  ],
  drop: [
    [0, 0],
    [28, 8],
    [60, -260],
    [110, -700],
    [REACH, -900],
  ],
};

export function profileHeight(side: LayoutSide | 'near', d: number): number {
  const points = PROFILES[side];
  for (let i = 1; i < points.length; i++) {
    const [d1, h1] = points[i]!;
    const [d0, h0] = points[i - 1]!;
    if (d <= d1) return h0 + ((h1 - h0) * Math.max(0, d - d0)) / (d1 - d0);
  }
  return points[points.length - 1]![1];
}

/** Smooth noise in 0-1 from world pixels, the same every time. */
export function noise(x: number, y: number, cell: number, seed: number): number {
  const value = (i: number, j: number) => {
    const h = Math.sin(i * 127.1 + j * 311.7 + seed * 0.013) * 43758.5453;
    return h - Math.floor(h);
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const u = x / cell;
  const v = y / cell;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fx = smooth(u - i);
  const fy = smooth(v - j);
  const top = value(i, j) * (1 - fx) + value(i + 1, j) * fx;
  const bottom = value(i, j + 1) * (1 - fx) + value(i + 1, j + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}

/** A point on the play area's edge and the way out from it (a unit vector). */
export interface EdgePoint {
  x: number;
  y: number;
  outX: number;
  outY: number;
}

/** The edge of the play area, all the way round (clockwise from the far left), corners fanned. */
export function edgePoints(size: SceneShape): EdgePoint[] {
  const { width: w, height: h } = size;
  const points: EdgePoint[] = [];
  const corners = [
    { from: [0, 0], to: [w, 0], out: -Math.PI / 2 },
    { from: [w, 0], to: [w, h], out: 0 },
    { from: [w, h], to: [0, h], out: Math.PI / 2 },
    { from: [0, h], to: [0, 0], out: Math.PI },
  ] as const;
  for (const { from, to, out } of corners) {
    const steps = Math.max(2, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / ALONG));
    for (let i = 0; i <= steps; i++)
      points.push({
        x: from[0] + ((to[0] - from[0]) * i) / steps,
        y: from[1] + ((to[1] - from[1]) * i) / steps,
        // Exactly straight out along a side.
        outX: Math.round(Math.cos(out)),
        outY: Math.round(Math.sin(out)),
      });
    for (let i = 1; i < CORNER_STEPS; i++) {
      const angle = out + ((Math.PI / 2) * i) / CORNER_STEPS;
      points.push({ x: to[0], y: to[1], outX: Math.cos(angle), outY: Math.sin(angle) });
    }
  }
  return points;
}

/** The middle of the path at each point down the scene (world pixels). */
export function pathX(size: SceneShape, y: number): number {
  const t = y / size.height;
  // It bends gently, and straightens past the far edge toward what stands there.
  return size.width * (0.5 + 0.2 * Math.sin(Math.max(-0.25, t) * Math.PI * 1.6 + 0.4));
}
export const PATH_WIDTH = 150;

export interface Surround {
  /** Where the point `d` pixels out from an edge point is, and the land's height there. */
  at(edge: EdgePoint, d: number): { x: number; y: number; h: number };
  /** How much of a kind of side an edge point is (0-1): corners are some of each. */
  share(edge: EdgePoint, kind: LayoutSide): number;
  seed: number;
}

export function surround(layout: WorldLayout, size: SceneShape, name: string): Surround {
  const seed = hashString(`surround:${name}`) % 10_000;
  const sides = (e: EdgePoint): [LayoutSide | 'near', number][] => {
    const weights: [LayoutSide | 'near', number][] = [
      [layout.far, Math.max(0, -e.outY) ** 2],
      ['near', Math.max(0, e.outY) ** 2],
      [layout.left, Math.max(0, -e.outX) ** 2],
      [layout.right, Math.max(0, e.outX) ** 2],
    ];
    return weights.filter(([, w]) => w > 1e-9);
  };
  return {
    seed,
    share: (e, kind) => sides(e).reduce((sum, [side, w]) => sum + (side === kind ? w : 0), 0),
    at(e, d) {
      // Past the first bank the rings wander in and out, so cliffs and shores aren't straight.
      const wander = noise(e.x + e.outX * 900, e.y + e.outY * 900, 260, seed) - 0.35;
      const out = d <= 28 ? d : d * (1 + 0.45 * wander * Math.min(1, d / 200));
      const x = e.x + e.outX * out;
      const y = e.y + e.outY * out;
      let h = 0;
      for (const [side, w] of sides(e)) {
        let own = profileHeight(side, d);
        if (own > 30) own *= 0.7 + 0.6 * noise(x, y, side === 'hills' ? 520 : 380, seed + 7);
        h += own * w;
      }
      // The path leaves through a gap on the far side.
      if (layout.path && e.outY < 0 && h > 0) {
        const away = Math.abs(x - pathX(size, y)) / 340;
        const open = away >= 1 ? 1 : 0.18 + 0.82 * away * away * (3 - 2 * away);
        // Hills close behind it again, so it isn't a notch to the horizon.
        const closed = Math.min(1, Math.max(0, (d - 560) / 640));
        h *= open + (1 - open) * closed;
      }
      return { x, y, h };
    },
  };
}

/** A thing this tall standing alone on the far side is the world's landmark, this far off. */
const LANDMARK_HEIGHT = 300;
const LANDMARK_AWAY = 620;

export interface PlacedThing {
  slot: string;
  x: number;
  y: number;
  /** The land's height under it. */
  h: number;
  height: number;
  turn: number;
}

/** Sides things can stand on (not in water, not over a drop). */
const DRY: ReadonlySet<LayoutSide> = new Set(['hills', 'cliffs', 'river']);

/** The drawn land `d` pixels out from an edge point (straight lines between the rings). */
export function surfaceAt(
  land: Surround,
  e: EdgePoint,
  d: number,
): { x: number; y: number; h: number } {
  const k = Math.min(RINGS.length - 2, Math.max(0, RINGS.findIndex((r) => r > d) - 1));
  const a = land.at(e, RINGS[k]!);
  const b = land.at(e, RINGS[k + 1]!);
  const t = Math.min(1, Math.max(0, (d - RINGS[k]!) / (RINGS[k + 1]! - RINGS[k]!)));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, h: a.h + (b.h - a.h) * t };
}

/**
 * Where the picture's things stand: big ones further back, small ones by the play area's edge,
 * spread along their sides, never in the river, on the path, on each other, or behind the hero
 * where the camera is.
 */
export function placeThings(layout: WorldLayout, size: SceneShape, name: string): PlacedThing[] {
  const land = surround(layout, size, name);
  const edge = edgePoints(size);
  const along: Record<'far' | 'left' | 'right', EdgePoint[]> = {
    // The far side reaches round both corners; the others stop short of the near ones.
    far: edge.filter((e) => e.outY < -0.6),
    left: edge.filter((e) => e.outX < -0.8 && e.y < size.height * 0.88),
    right: edge.filter((e) => e.outX > 0.8 && e.y < size.height * 0.88),
  };
  const placed: PlacedThing[] = [];
  const things = [...layout.things].sort((a, b) => b.height - a.height);
  things.forEach((thing, n) => {
    const at = thing.at.filter((side) => DRY.has(layout[side]));
    // The world's one big landmark stands where the path leads; other things avoid the path.
    const landmark = thing.count === 1 && at[0] === 'far' && thing.height >= LANDMARK_HEIGHT;
    for (let i = 0; i < thing.count && at.length > 0; i++) {
      const side = at[i % at.length]!;
      const rows = Math.ceil(thing.count / at.length);
      const r = (k: number) => noise(n * 91 + i * 37 + k * 53, k * 17 + i * 11, 1, land.seed);
      for (let tries = 0; tries < 12; tries++) {
        const share = (Math.floor(i / at.length) + r(tries * 3)) / rows;
        const spots = along[side];
        const near = layout[side] === 'river' ? 600 : thing.height < 90 ? 34 : 60;
        const d = near + thing.height * (0.5 + 1.3 * r(tries * 3 + 1));
        const goal = pathX(size, -LANDMARK_AWAY);
        const spot = landmark
          ? spots.reduce((a, b) =>
              Math.abs(b.x - goal) + Math.abs(b.outX) * 1e4 <
              Math.abs(a.x - goal) + Math.abs(a.outX) * 1e4
                ? b
                : a,
            )
          : spots[Math.min(spots.length - 1, Math.floor(share * spots.length))]!;
        const p = surfaceAt(land, spot, landmark ? LANDMARK_AWAY : d);
        if (p.h < 0) continue;
        if (
          !landmark &&
          layout.path &&
          p.y < 0 &&
          Math.abs(p.x - pathX(size, p.y)) < PATH_WIDTH / 2 + thing.height * 0.4
        )
          continue;
        const close = (o: PlacedThing) =>
          Math.hypot(o.x - p.x, o.y - p.y) < (o.height + thing.height) * 0.3;
        if (placed.some(close)) continue;
        placed.push({
          slot: thing.slot,
          ...p,
          height: Math.round(thing.height * (landmark ? 1 : 0.8 + 0.45 * r(tries * 3 + 2))),
          turn: landmark ? 0 : r(77) * Math.PI * 2,
        });
        break;
      }
    }
  });
  return placed;
}
