/**
 * A scene's shaped ground (`scene.ground`, 3D walk-around games): the height of the land under
 * any point, and how a model of the land is fitted to the scene. Plain math shared by the
 * runtime (where the hero can walk, with Rapier in `ground.ts`), the 3D view (what it draws)
 * and the platform's builder (which reads the heights from a land model with the same fit).
 *
 * Heights are world pixels, up is positive. The grid covers the scene: `columns` points across
 * (x from 0 to the scene's width), `rows` points from the top edge (y = 0) to the bottom. A
 * negative height means no land.
 */
import type { Ground } from '@sparkplay/spec';

export interface SceneSize {
  width: number;
  height: number;
}

/** The world position of grid point (column, row). */
export function gridPoint(
  ground: Pick<Ground, 'heights'>,
  size: SceneSize,
  column: number,
  row: number,
): { x: number; y: number } {
  const { columns, rows } = ground.heights;
  return { x: (column * size.width) / (columns - 1), y: (row * size.height) / (rows - 1) };
}

/**
 * The land's height at (x, y), blended from the four grid points around it, or null where
 * there is no land (any of the four is negative, or outside the scene).
 */
export function groundHeight(
  ground: Pick<Ground, 'heights'>,
  size: SceneSize,
  x: number,
  y: number,
): number | null {
  const { columns, rows, data } = ground.heights;
  if (x < 0 || y < 0 || x > size.width || y > size.height) return null;
  const gx = (x / size.width) * (columns - 1);
  const gy = (y / size.height) * (rows - 1);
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
export function topOfGround(ground: Pick<Ground, 'heights'>): number {
  return ground.heights.data.reduce((top, h) => Math.max(top, h), 0);
}
