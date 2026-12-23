import { describe, expect, it } from 'vitest';
import type { Rgb } from './ground-bake.js';
import { hsv, landSurface, looksLikePath, looksLikeWater } from './land-surface.js';

const GRASS: Rgb = [86, 160, 70];
const WATER: Rgb = [52, 120, 200];
const SAND: Rgb = [214, 186, 132];

/** A 20 x 12 land colored by `paint` (undefined: no land there). */
function land(paint: (c: number, r: number) => Rgb | undefined) {
  const columns = 20;
  const rows = 12;
  const colors: (Rgb | undefined)[] = [];
  const data: number[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const color = paint(c, r);
      colors.push(color);
      data.push(color ? 100 : -1);
    }
  return { colors, heights: { columns, rows, data } };
}

const count = (kinds: readonly string[], kind: string) => kinds.filter((k) => k === kind).length;

describe('water and paths on a land', () => {
  it('tells water, paths and grass apart by color', () => {
    expect(hsv([255, 0, 0])).toEqual({ h: 0, s: 1, v: 1 });
    expect(looksLikeWater(WATER)).toBe(true);
    expect(looksLikeWater([40, 170, 170])).toBe(true); // Blue-green.
    expect(looksLikeWater(GRASS)).toBe(false);
    expect(looksLikeWater([150, 160, 170])).toBe(false); // Grey-blue stone isn't water.
    expect(looksLikePath(SAND)).toBe(true);
    expect(looksLikePath([200, 200, 200])).toBe(true); // Stone.
    expect(looksLikePath(GRASS)).toBe(false);
    expect(looksLikePath([230, 80, 150])).toBe(false); // Pink candy.
  });

  it('finds a pond and a path, and leaves lone specks as ground', () => {
    const { colors, heights } = land((c, r) => {
      if (c >= 12 && c <= 16 && r >= 3 && r <= 7) return WATER;
      if (c === 5 || c === 6) return SAND;
      if (c === 1 && r === 1) return WATER; // A blue flower.
      if (c === 9 && r === 9) return [235, 235, 235]; // A white stone.
      return GRASS;
    });
    const surface = landSurface(colors, heights);
    const at = (c: number, r: number) => surface.kinds[r * 20 + c];
    expect(at(14, 5)).toBe('water');
    expect(at(5, 4)).toBe('path');
    expect(at(1, 1)).toBe('ground');
    expect(at(9, 9)).toBe('ground');
    expect(at(10, 2)).toBe('ground');
    expect(count(surface.kinds, 'water')).toBe(25);
    expect(count(surface.kinds, 'path')).toBe(24);
  });

  it('marks no land as none', () => {
    const { colors, heights } = land((c) => (c < 3 ? undefined : GRASS));
    const surface = landSurface(colors, heights);
    expect(surface.kinds[0]).toBe('none');
    expect(surface.kinds[5]).toBe('ground');
  });

  it("calls a land that's nearly all blue or all sand its ground, not water or a path", () => {
    const blue = land((c) => (c < 3 ? GRASS : WATER));
    expect(count(landSurface(blue.colors, blue.heights).kinds, 'water')).toBe(0);
    // A desert: sand everywhere with a few rocks. The sand is the ground.
    const desert = land((c, r) => (c === 4 && r === 4 ? [120, 100, 90] : SAND));
    expect(count(landSurface(desert.colors, desert.heights).kinds, 'path')).toBe(0);
  });

  it("doesn't call a path what is only the ground's own color", () => {
    // Pale ground (a snowy world): the snow itself looks like stone, but it is the ground.
    const snow = land((c) => (c === 8 || c === 9 ? [90, 90, 100] : [235, 240, 245]));
    expect(count(landSurface(snow.colors, snow.heights).kinds, 'path')).toBe(0);
  });
});
