/**
 * Water and paths on a world's land (roadmap D3), read from the land model's colors at each
 * point of its ground (`bakeLand`). The layout keeps scenery off both and the hero's start out
 * of the water (the 2026-11-25 judges: "things stand in the pool"; flat water counted as
 * walkable land).
 *
 * Plain rules on the colors, the same for any world (nothing is named for a place):
 *
 * - **water** is clearly blue or blue-green;
 * - a **path** is a pale, plain color (dirt, sand, stone) that stands out from the land's own
 *   ground color;
 * - a lone point is neither (one blue flower or a white rock isn't a pond or a path);
 * - when nearly all the land reads as one of them, it is the ground itself (a blue candy world,
 *   a sandy desert), not water or a path.
 */
import type { Rgb } from './ground-bake.js';

export type SurfaceKind = 'none' | 'ground' | 'water' | 'path';

/** What each point of a land's ground is, row by row like `ground.heights`. */
export interface LandSurface {
  columns: number;
  rows: number;
  kinds: SurfaceKind[];
}

/** More of the land than this reading as water or path means it's the land's own ground. */
export const MOST_OF_THE_LAND = { water: 0.5, path: 0.4 } as const;

/** Hue (0-360), saturation and value (0-1) of a color. */
export function hsv([r, g, b]: Rgb): { h: number; s: number; v: number } {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  return { h: (h + 360) % 360, s: max === 0 ? 0 : d / max, v: max / 255 };
}

/** Clearly blue or blue-green: a pond, a river, the sea. */
export function looksLikeWater(color: Rgb): boolean {
  const { h, s, v } = hsv(color);
  return h >= 165 && h <= 250 && s >= 0.3 && v >= 0.2;
}

/** Pale and plain: dirt, sand, gravel or stone (a path, if it stands out from the ground). */
export function looksLikePath(color: Rgb): boolean {
  const { h, s, v } = hsv(color);
  const stone = s < 0.25 && v > 0.5;
  const dirt = h >= 15 && h <= 55 && s >= 0.12 && s < 0.65 && v > 0.4;
  return stone || dirt;
}

/** How far apart two colors are (0-441). */
function apart(a: Rgb, b: Rgb): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** A path stands out from the ground by at least this much (`apart`). */
const PATH_CONTRAST = 55;

/** The land's own ground color: the middle value of each channel over the dry land. */
function groundColor(colors: readonly (Rgb | undefined)[], skip: readonly boolean[]): Rgb {
  const channel = (k: 0 | 1 | 2) => {
    const values = colors
      .filter((c, i): c is Rgb => c !== undefined && !skip[i])
      .map((c) => c[k])
      .sort((a, b) => a - b);
    return values.length ? values[Math.floor(values.length / 2)]! : 0;
  };
  return [channel(0), channel(1), channel(2)];
}

/**
 * Reads water and paths from a land's colors (`bakeLand`): `colors` and `heights` row by row,
 * `columns` across. Points with no land (a negative height) are `none`.
 */
export function landSurface(
  colors: readonly (Rgb | undefined)[],
  heights: { columns: number; rows: number; data: readonly number[] },
): LandSurface {
  const { columns, rows, data } = heights;
  const land = data.map((h, i) => h >= 0 && colors[i] !== undefined);
  const landCount = land.filter(Boolean).length;
  const water = land.map((on, i) => on && looksLikeWater(colors[i]!));
  const keep = (marks: boolean[]) => withNeighbors(marks, columns, rows, 2);
  let wet = keep(water);
  if (wet.filter(Boolean).length > landCount * MOST_OF_THE_LAND.water) wet = wet.map(() => false);
  const ground = groundColor(colors, wet);
  const pathLike = land.map(
    (on, i) =>
      on && !wet[i] && looksLikePath(colors[i]!) && apart(colors[i]!, ground) >= PATH_CONTRAST,
  );
  let path = keep(pathLike);
  if (path.filter(Boolean).length > landCount * MOST_OF_THE_LAND.path) path = path.map(() => false);
  const kinds = data.map((h, i): SurfaceKind => {
    if (h < 0) return 'none';
    return wet[i] ? 'water' : path[i] ? 'path' : 'ground';
  });
  return { columns, rows, kinds };
}

/** The marked points with at least `min` marked neighbors (of eight): no lone specks. */
function withNeighbors(marks: boolean[], columns: number, rows: number, min: number): boolean[] {
  return marks.map((on, i) => {
    if (!on) return false;
    const c = i % columns;
    const r = Math.floor(i / columns);
    let n = 0;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (!dc && !dr) continue;
        const nc = c + dc;
        const nr = r + dr;
        if (nc >= 0 && nr >= 0 && nc < columns && nr < rows && marks[nr * columns + nc]) n++;
      }
    return n >= min;
  });
}
