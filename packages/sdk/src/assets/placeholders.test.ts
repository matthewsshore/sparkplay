import { describe, expect, it } from 'vitest';
import { minimalManifest } from '../runtime/test-manifests.js';
import {
  BACKGROUND_TILE,
  backgroundDots,
  darken,
  DEFAULT_SHAPES,
  hashString,
  lighten,
  MAX_TEXTURE_SIZE,
  PALETTES,
  placeholderFor,
  shapePoints,
  textureSizeFor,
} from './placeholders.js';

describe('placeholderFor', () => {
  it('uses the manifest placeholder when there is one', () => {
    expect(
      placeholderFor('dragon', { kind: 'hero', placeholder: { shape: 'star', color: '#123456' } }),
    ).toEqual({ shape: 'star', color: '#123456' });
  });

  it('picks the default shape and a palette color for the kind', () => {
    for (const kind of Object.keys(DEFAULT_SHAPES) as (keyof typeof DEFAULT_SHAPES)[]) {
      const p = placeholderFor('thing', { kind });
      expect(p.shape).toBe(DEFAULT_SHAPES[kind]);
      expect(PALETTES[kind]).toContain(p.color);
    }
  });

  it('is stable for a slot id and varies between slots', () => {
    expect(placeholderFor('star', { kind: 'collectible' })).toEqual(
      placeholderFor('star', { kind: 'collectible' }),
    );
    const colors = new Set(
      ['star', 'gem', 'coin', 'apple', 'key', 'moon'].map(
        (id) => placeholderFor(id, { kind: 'collectible' }).color,
      ),
    );
    expect(colors.size).toBeGreaterThan(1);
  });

  it('refuses sound slots', () => {
    expect(() => placeholderFor('boom', { kind: 'sfx' })).toThrow(/sound slot/);
  });
});

describe('textureSizeFor', () => {
  it('uses the largest entity drawn with the slot', () => {
    const manifest = minimalManifest();
    manifest.entities['big-star'] = {
      asset: 'star',
      size: { width: 100, height: 20 },
      behaviors: [],
    };
    expect(textureSizeFor(manifest, 'star')).toEqual({ width: 100, height: 32 });
  });

  it('defaults to 64 x 64 and caps huge sizes', () => {
    const manifest = minimalManifest();
    expect(textureSizeFor(manifest, 'hero')).toEqual({ width: 64, height: 64 });
    expect(textureSizeFor(manifest, 'unused')).toEqual({ width: 64, height: 64 });
    manifest.entities.hero!.size = { width: 4000, height: 10.5 };
    expect(textureSizeFor(manifest, 'hero')).toEqual({ width: MAX_TEXTURE_SIZE, height: 11 });
  });
});

describe('shapePoints', () => {
  const inside = (points: { x: number; y: number }[], w: number, h: number) =>
    points.every((p) => p.x >= -1e-9 && p.x <= w + 1e-9 && p.y >= -1e-9 && p.y <= h + 1e-9);

  it.each([
    ['triangle', 3],
    ['diamond', 4],
    ['star', 10],
  ] as const)('%s has %i corners inside the box', (shape, corners) => {
    const points = shapePoints(shape, 80, 40);
    expect(points).toHaveLength(corners);
    expect(inside(points, 80, 40)).toBe(true);
  });

  it('star reaches the top edge and the middle of the box', () => {
    const [top] = shapePoints('star', 100, 100);
    expect(top!.x).toBeCloseTo(50);
    expect(top!.y).toBeCloseTo(0);
  });

  it('rect and circle are drawn directly', () => {
    expect(shapePoints('rect', 10, 10)).toEqual([]);
    expect(shapePoints('circle', 10, 10)).toEqual([]);
  });
});

describe('colors', () => {
  it('darkens and lightens', () => {
    expect(darken('#ffffff', 0.5)).toBe('#808080');
    expect(darken('#ff8800', 0)).toBe('#ff8800');
    expect(lighten('#000000', 0.5)).toBe('#808080');
    expect(lighten('#123456', 1)).toBe('#ffffff');
  });
});

describe('backgroundDots', () => {
  it('is stable per slot, inside the tile, and differs between slots', () => {
    const a = backgroundDots('night-sky');
    expect(a).toEqual(backgroundDots('night-sky'));
    expect(a).not.toEqual(backgroundDots('hills'));
    for (const dot of a) {
      expect(dot.x).toBeGreaterThanOrEqual(0);
      expect(dot.x).toBeLessThan(BACKGROUND_TILE);
      expect(dot.r).toBeGreaterThan(0);
    }
  });
});

it('hashString is stable', () => {
  expect(hashString('star')).toBe(hashString('star'));
  expect(hashString('star')).not.toBe(hashString('stars'));
});
