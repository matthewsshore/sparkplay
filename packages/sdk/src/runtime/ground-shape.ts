/**
 * A scene's shaped ground (`scene.ground`, 3D walk-around games): the height of the land under
 * any point, and how a model of the land is fitted to the scene. Plain math shared by the
 * runtime (where the hero can walk, with Rapier in `ground.ts`), the 3D view (what it draws)
 * and the platform's builder (which reads the heights from a land model with the same fit).
 *
 * Heights are world pixels, up is positive. The grid covers the land's area (the scene, unless
 * the ground has an `area`): `columns` points across, `rows` points from its top edge to the
 * bottom. A negative height means no land. An expansive world adds ground `around` the land,
 * covering the whole scene.
 */
import type { Ground } from '@sparkplay/spec';

export interface SceneSize {
  width: number;
  height: number;
}

/** A rectangle of the scene (world pixels). */
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where the land (its model and `heights`) sits: its `area`, or the whole scene. */
export function landArea(ground: Pick<Ground, 'area'>, size: SceneSize): Area {
  return ground.area ?? { x: 0, y: 0, width: size.width, height: size.height };
}

/** The world position of grid point (column, row) of the land's `heights`. */
export function gridPoint(
  ground: Pick<Ground, 'heights' | 'area'>,
  size: SceneSize,
  column: number,
  row: number,
): { x: number; y: number } {
  const { columns, rows } = ground.heights;
  const area = landArea(ground, size);
  return {
    x: area.x + (column * area.width) / (columns - 1),
    y: area.y + (row * area.height) / (rows - 1),
  };
}

/** The world position of grid point (column, row) of the ground `around` the land. */
export function aroundPoint(
  around: NonNullable<Ground['around']>,
  size: SceneSize,
  column: number,
  row: number,
): { x: number; y: number } {
  return {
    x: (column * size.width) / (around.columns - 1),
    y: (row * size.height) / (around.rows - 1),
  };
}

/** A grid's height at (x, y) in the rectangle it covers, or null where it has no land. */
function sample(
  grid: { columns: number; rows: number; data: readonly number[] },
  area: Area,
  x: number,
  y: number,
): number | null {
  const { columns, rows, data } = grid;
  if (x < area.x || y < area.y || x > area.x + area.width || y > area.y + area.height) return null;
  const gx = ((x - area.x) / area.width) * (columns - 1);
  const gy = ((y - area.y) / area.height) * (rows - 1);
  const c0 = Math.min(columns - 2, Math.floor(gx));
  const r0 = Math.min(rows - 2, Math.floor(gy));
  const fx = gx - c0;
  const fy = gy - r0;
  const at = (c: number, r: number) => data[r * columns + c]!;
  const h00 = at(c0, r0);
  const h10 = at(c0 + 1, r0);
  const h01 = at(c0, r0 + 1);
  const h11 = at(c0 + 1, r0 + 1);
  if (h00 < 0 || h10 < 0 || h01 < 0 || h11 < 0) return null;
  return (h00 * (1 - fx) + h10 * fx) * (1 - fy) + (h01 * (1 - fx) + h11 * fx) * fy;
}

/** The land's own height at (x, y) (its `heights` in its area), or null where it has none. */
export function landHeight(
  ground: Pick<Ground, 'heights' | 'area'>,
  size: SceneSize,
  x: number,
  y: number,
): number | null {
  return sample(ground.heights, landArea(ground, size), x, y);
}

/**
 * The ground's height at (x, y), blended from the four grid points around it: the land's where
 * it has land, else the ground `around` it (an expansive world), else null (no land: the edge of
 * an island, a pond, or outside the scene).
 */
export function groundHeight(
  ground: Pick<Ground, 'heights' | 'area' | 'around' | 'endless'>,
  size: SceneSize,
  x: number,
  y: number,
): number | null {
  const land = landHeight(ground, size, x, y);
  if (land !== null) return land;
  if (ground.endless) {
    if (x < 0 || y < 0 || x > size.width || y > size.height) return null;
    return endlessHeight(ground as Ground, size, x, y);
  }
  if (!ground.around) return null;
  return sample(ground.around, { x: 0, y: 0, width: size.width, height: size.height }, x, y);
}

/** Smooth value noise in [0, 1] for a seed (the same every time). */
export function hillNoise(u: number, v: number, seed = 0): number {
  const value = (x: number, y: number) => {
    const h = Math.sin(x * 127.1 + y * 311.7 + seed * 0.000123) * 43758.5453;
    return h - Math.floor(h);
  };
  const x = Math.floor(u);
  const y = Math.floor(v);
  const fx = u - x;
  const fy = v - y;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = value(x, y) * (1 - sx) + value(x + 1, y) * sx;
  const bottom = value(x, y + 1) * (1 - sx) + value(x + 1, y + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

/** Rolling hills at (x, y): two scales of smooth noise, at most about 150 px high. */
export function rollingHills(x: number, y: number, seed = 0): number {
  return 90 * hillNoise(x / 2200, y / 2200, seed) + 60 * hillNoise(x / 900, y / 900, seed + 1);
}

/** A land's rim (its points with land beside no land), worked out once per ground. */
const rims = new WeakMap<object, { x: number; y: number; h: number }[]>();
export function landRim(
  ground: Pick<Ground, 'heights' | 'area'>,
  size: SceneSize,
): { x: number; y: number; h: number }[] {
  const known = rims.get(ground.heights);
  if (known) return known;
  const { columns, rows, data } = ground.heights;
  const rim: { x: number; y: number; h: number }[] = [];
  const at = (c: number, r: number) =>
    c < 0 || r < 0 || c >= columns || r >= rows ? -1 : data[r * columns + c]!;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const h = at(c, r);
      if (h < 0) continue;
      if (at(c + 1, r) < 0 || at(c - 1, r) < 0 || at(c, r + 1) < 0 || at(c, r - 1) < 0)
        rim.push({ ...gridPoint(ground, size, c, r), h });
    }
  rims.set(ground.heights, rim);
  return rim;
}

/**
 * The height of ground rising to meet a land's rim at (x, y): the nearest rim point's height,
 * falling away over a distance that keeps the slope walkable (about 25 degrees at most).
 */
export function apronHeight(
  ground: Pick<Ground, 'heights' | 'area'>,
  size: SceneSize,
  x: number,
  y: number,
): number {
  const area = landArea(ground, size);
  // Far from the land, no apron (and no need to look at the rim).
  const dx = Math.max(area.x - x, 0, x - (area.x + area.width));
  const dy = Math.max(area.y - y, 0, y - (area.y + area.height));
  if (Math.hypot(dx, dy) > 10_000) return 0;
  const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  let apron = 0;
  for (const q of landRim(ground, size)) {
    const reach = Math.max(700, q.h * 2.2);
    const d = Math.hypot(x - q.x, y - q.y);
    if (d < reach) apron = Math.max(apron, q.h * (1 - smooth(d / reach)));
  }
  return apron;
}

/** How many regions endless ground has (big patches, each with its own tint and things). */
export const REGIONS = 3;

/**
 * Which region of endless ground (x, y) is in: a very slow noise from the seed, so regions are
 * patches thousands of pixels across, the same every time.
 */
export function regionAt(x: number, y: number, seed = 0): number {
  const n =
    hillNoise(x / 9000, y / 9000, seed + 7) * 0.7 + hillNoise(x / 4000, y / 4000, seed + 9) * 0.3;
  return Math.max(0, Math.min(REGIONS - 1, Math.floor(n * REGIONS * 1.15 - 0.075 * REGIONS)));
}

/** Endless ground at (x, y): rolling hills from the ground's seed, rising to meet the land. */
export function endlessHeight(ground: Ground, size: SceneSize, x: number, y: number): number {
  const seed = ground.endless?.seed ?? 0;
  return Math.max(rollingHills(x, y, seed), apronHeight(ground, size, x, y));
}

/** A model's bounds (its own units): x across, y up, z toward the viewer. */
export interface ModelBounds {
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
}

/**
 * How a land model is fitted to the scene: scaled evenly so its footprint fits, centered, its
 * lowest point at height 0. A model point (mx, my, mz) lands at world (x, y) with height h:
 * x = mx * scale + offsetX, y = mz * scale + offsetY, h = my * scale + offsetHeight.
 */
export function groundFit(
  bounds: ModelBounds,
  size: SceneSize,
): { scale: number; offsetX: number; offsetY: number; offsetHeight: number } {
  const spanX = Math.max(1e-6, bounds.max.x - bounds.min.x);
  const spanZ = Math.max(1e-6, bounds.max.z - bounds.min.z);
  const scale = Math.min(size.width / spanX, size.height / spanZ);
  return {
    scale,
    offsetX: size.width / 2 - ((bounds.min.x + bounds.max.x) / 2) * scale,
    offsetY: size.height / 2 - ((bounds.min.z + bounds.max.z) / 2) * scale,
    offsetHeight: -bounds.min.y * scale,
  };
}

/** The highest land in the ground (0 if it has none), e.g. for framing. */
export function topOfGround(ground: Pick<Ground, 'heights' | 'around' | 'endless'>): number {
  const land = ground.heights.data.reduce((top, h) => Math.max(top, h), 0);
  if (ground.endless) return Math.max(land, 150);
  return (ground.around?.data ?? []).reduce((top, h) => Math.max(top, h), land);
}

/** The heights of the ground under a box's footprint (a small grid), where there is ground. */
function footprintHeights(
  ground: Pick<Ground, 'heights' | 'area' | 'around' | 'endless'>,
  size: SceneSize,
  box: { x: number; y: number; width: number; depth: number },
): number[] {
  const heights: number[] = [];
  for (let i = 0; i <= 4; i++)
    for (let j = 0; j <= 4; j++) {
      const h = groundHeight(
        ground,
        size,
        box.x + (i / 4 - 0.5) * box.width,
        box.y + (j / 4 - 0.5) * box.depth,
      );
      if (h !== null) heights.push(h);
    }
  return heights;
}

/**
 * Where a box standing on the ground sits (its footprint centered on x, y; `depth` runs along
 * the floor): the lowest ground under it, sampled on a small grid, so a crate on a slope sinks
 * into it instead of floating off its low side. The ground under its middle if none is found.
 */
export function footprintBase(
  ground: Pick<Ground, 'heights' | 'area' | 'around' | 'endless'>,
  size: SceneSize,
  box: { x: number; y: number; width: number; depth: number },
): number {
  const heights = footprintHeights(ground, size, box);
  return heights.length ? Math.min(...heights) : (groundHeight(ground, size, box.x, box.y) ?? 0);
}

/** The highest ground under a box's footprint (see `footprintBase`). */
export function footprintTop(
  ground: Pick<Ground, 'heights' | 'area' | 'around' | 'endless'>,
  size: SceneSize,
  box: { x: number; y: number; width: number; depth: number },
): number {
  const heights = footprintHeights(ground, size, box);
  return heights.length ? Math.max(...heights) : (groundHeight(ground, size, box.x, box.y) ?? 0);
}
