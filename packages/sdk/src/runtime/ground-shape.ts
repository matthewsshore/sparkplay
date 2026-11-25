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
  ground: Pick<Ground, 'heights' | 'area' | 'around'>,
  size: SceneSize,
  x: number,
  y: number,
): number | null {
  const land = landHeight(ground, size, x, y);
  if (land !== null || !ground.around) return land;
  return sample(ground.around, { x: 0, y: 0, width: size.width, height: size.height }, x, y);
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
export function topOfGround(ground: Pick<Ground, 'heights' | 'around'>): number {
  const land = ground.heights.data.reduce((top, h) => Math.max(top, h), 0);
  return (ground.around?.data ?? []).reduce((top, h) => Math.max(top, h), land);
}
