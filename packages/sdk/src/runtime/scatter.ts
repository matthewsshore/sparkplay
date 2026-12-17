/**
 * Scenery scattered over a walk-around world's ground (`around.scatter`, `endless.scatter`): where
 * each piece goes (the same places every time), shared by the drawing (three/view.ts) and the
 * physics (ground.ts), so a tree you see is the tree you bump into. Scenery about as tall as a
 * small child's hero or taller is solid; smaller pieces (flowers, grass) are walked through.
 */
import type { Ground } from '@sparkplay/spec';
import { landHeight, regionAt } from './ground-shape.js';

export type ScatterField = NonNullable<NonNullable<Ground['endless']>['scatter']>[number];

/** Scattered scenery stays this far from the world's edge (its border hills climb there). */
export const SCATTER_BORDER = 1300;
/** ...and from the hero's start (world pixels). */
export const SCATTER_CLEAR = 300;
/**
 * Where one kind of scattered scenery goes (`around.scatter`): a grid every `spacing` pixels,
 * each point nudged, turned and sized by a hash of where it is and which kind it is, so the
 * same game always draws the same field.
 */
export function scatterPlaces(
  spacing: number,
  kind: number,
  size: { width: number; height: number },
  /** Only the places in this part of the world (endless ground draws it chunk by chunk). */
  within: { x: number; y: number; width: number; height: number } = {
    x: 0,
    y: 0,
    ...size,
  },
): { x: number; y: number; turn: number; grow: number }[] {
  const hash = (a: number, b: number, c: number) => {
    const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + kind * 19.19) * 43758.5453;
    return h - Math.floor(h);
  };
  const places: { x: number; y: number; turn: number; grow: number }[] = [];
  const fromX = Math.max(0, Math.floor(within.x / spacing));
  const fromY = Math.max(0, Math.floor(within.y / spacing));
  for (let gy = fromY; gy * spacing < Math.min(size.height, within.y + within.height); gy++)
    for (let gx = fromX; gx * spacing < Math.min(size.width, within.x + within.width); gx++) {
      const x = (gx + 0.15 + hash(gx, gy, 1) * 0.7) * spacing;
      const y = (gy + 0.15 + hash(gx, gy, 2) * 0.7) * spacing;
      if (x > size.width || y > size.height) continue;
      if (x < within.x || y < within.y) continue;
      if (x >= within.x + within.width || y >= within.y + within.height) continue;
      places.push({ x, y, turn: hash(gx, gy, 3) * Math.PI * 2, grow: 0.8 + hash(gx, gy, 4) * 0.4 });
    }
  return places;
}

/** One placed piece of scenery. */
export interface ScatterSite {
  x: number;
  y: number;
  turn: number;
  grow: number;
}

/**
 * Where one kind of scenery goes: its jittered grid (in this part of the world), its region,
 * a landmark's group, and never on the land, near the world's edge or the hero's start.
 */
export function scatterSites(
  shape: Ground,
  size: { width: number; height: number },
  field: ScatterField,
  index: number,
  start: { x: number; y: number } | undefined,
  within?: { x: number; y: number; width: number; height: number },
): ScatterSite[] {
  const seed = shape.endless?.seed ?? 0;
  const sites = scatterPlaces(field.spacing, index, size, within).filter(
    (p) => field.region === undefined || regionAt(p.x, p.y, seed) === field.region,
  );
  // A landmark: a little group at each place, spread round it.
  const group = field.cluster ?? 1;
  const spread = field.size * 1.6;
  return sites
    .flatMap((p) =>
      Array.from({ length: group }, (_, n) =>
        n === 0
          ? p
          : {
              ...p,
              x: p.x + Math.cos(p.turn * 3 + n * 2.39) * spread * (0.8 + (n % 2) * 0.5),
              y: p.y + Math.sin(p.turn * 3 + n * 2.39) * spread * (0.8 + (n % 2) * 0.5),
              turn: p.turn + n,
            },
      ),
    )
    .filter(
      (p) =>
        landHeight(shape, size, p.x, p.y) === null &&
        Math.min(p.x, p.y, size.width - p.x, size.height - p.y) > SCATTER_BORDER &&
        (!start || Math.hypot(p.x - start.x, p.y - start.y) > SCATTER_CLEAR),
    );
}

/** Scenery at least this tall (world pixels, as drawn) is solid: you bump into it. */
export const SOLID_SCENERY = 64;
/** A solid piece's footprint: a round post this share of its height across (trunks, walls). */
export const SCENERY_FOOTPRINT = 0.3;

/** The solid part of a piece of scenery, or undefined for one you walk through. */
export function sceneryPost(
  field: ScatterField,
  site: ScatterSite,
): { radius: number; height: number } | undefined {
  const height = field.size * site.grow;
  if (height < SOLID_SCENERY) return undefined;
  return { radius: (height * SCENERY_FOOTPRINT) / 2, height };
}

/**
 * True if (x, y) is inside a solid piece of scattered scenery, or closer to one than `margin`
 * (world pixels): a thing put there would be out of the hero's reach, stuck in a house's post or
 * a tree's trunk. `start` is where the hero started (scenery keeps clear of it).
 */
export function insideScenery(
  shape: Ground,
  size: { width: number; height: number },
  start: { x: number; y: number } | undefined,
  x: number,
  y: number,
  margin: number,
): boolean {
  const fields = shape.endless?.scatter ?? shape.around?.scatter ?? [];
  for (const [index, field] of fields.entries()) {
    // A landmark's group spreads up to this far from its grid point; pieces grow up to 1.2 times.
    const reach = field.size * 1.6 * 1.3 + field.size * 1.2 * SCENERY_FOOTPRINT + margin;
    const within = { x: x - reach, y: y - reach, width: reach * 2, height: reach * 2 };
    for (const site of scatterSites(shape, size, field, index, start, within)) {
      const post = sceneryPost(field, site);
      if (post && Math.hypot(site.x - x, site.y - y) < post.radius + margin) return true;
    }
  }
  return false;
}
