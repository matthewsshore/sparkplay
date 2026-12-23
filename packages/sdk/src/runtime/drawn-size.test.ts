import { describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import {
  boxIn,
  flatModelHeight,
  flatPatch,
  PATCH_HEIGHT,
  SIZE_IN_3D,
  sizeFactor,
  standingHeight,
} from './drawn-size.js';
import { World } from './world.js';

const manifest = (view: '2d' | '3d', movement = 'platformer'): GameManifest =>
  GameManifestSchema.parse({
    manifestVersion: 1,
    title: 'Sizes',
    display: { view },
    assets: {
      hero: { kind: 'hero', placeholder: { shape: 'rect', color: '#ff0000' } },
      coin: { kind: 'collectible', placeholder: { shape: 'circle', color: '#ffff00' } },
      dirt: { kind: 'terrain', placeholder: { shape: 'rect', color: '#884400' } },
    },
    entities: {
      hero: {
        asset: 'hero',
        size: { width: 40, height: 40 },
        behaviors: [{ type: movement, speed: 200 }],
      },
      coin: { asset: 'coin', behaviors: [{ type: 'collectible' }] },
      dirt: { asset: 'dirt', size: { width: 64, height: 64 }, behaviors: [{ type: 'solid' }] },
    },
    player: 'hero',
    rules: { win: { type: 'collect', entity: 'coin', count: 1 } },
    scenes: [
      {
        id: 's',
        spawns: [
          { place: 'at', entity: 'hero', x: 100, y: 100 },
          { place: 'at', entity: 'coin', x: 300, y: 100 },
        ],
      },
    ],
    hooks: [],
  });

describe('what you see is what collides (3D games)', () => {
  it('3D characters and items are bigger boxes; terrain and 2D games keep their size', () => {
    expect(sizeFactor(manifest('3d'), 'hero')).toBe(SIZE_IN_3D.hero);
    expect(sizeFactor(manifest('3d'), 'coin')).toBe(SIZE_IN_3D.collectible);
    expect(sizeFactor(manifest('3d'), 'dirt')).toBe(1);
    expect(sizeFactor(manifest('2d'), 'hero')).toBe(1);
  });

  it('side-on, a bigger box keeps its feet where it was placed; on the floor it stays centered', () => {
    const side = boxIn(manifest('3d'), 'hero', { x: 100, y: 200 }, { width: 40, height: 40 });
    expect(side).toEqual({ x: 100, y: 190, width: 60, height: 60 });
    expect(side.y + side.height / 2).toBe(200 + 20);
    const floor = boxIn(
      manifest('3d', 'top-down'),
      'hero',
      { x: 100, y: 200 },
      { width: 40, height: 40 },
    );
    expect(floor).toEqual({ x: 100, y: 200, width: 60, height: 60 });
  });

  it('the world spawns and collides with the bigger box', () => {
    const world = new World(manifest('3d'), { seed: 1 });
    const hero = world.spawn('hero', 100, 200);
    expect([hero.width, hero.height]).toEqual([60, 60]);
    const flat = new World(manifest('2d'), { seed: 1 });
    expect(flat.spawn('hero', 100, 200).width).toBe(40);
  });
});

describe('water and paths lie flat in walk-around games', () => {
  it('knows them by the last word of their name', () => {
    for (const slot of ['pond', 'duck-pond', 'river', 'river-bend', 'water-tile-2', 'lava-pool'])
      expect(flatPatch(slot, 'terrain')).toBe(PATCH_HEIGHT.water);
    for (const slot of ['garden-path', 'path-1', 'road', 'forest-trails'])
      expect(flatPatch(slot, 'terrain')).toBe(PATCH_HEIGHT.path);
    expect(flatPatch('puddle-of-mud', 'hazard')).toBe(PATCH_HEIGHT.water);
    expect(flatPatch('bottle-of-water', 'terrain')).toBeUndefined();
    // A pond that hurts is a danger, and just as flat.
    expect(flatPatch('pond', 'hazard')).toBe(PATCH_HEIGHT.water);
  });

  it('leaves things that only mention water or a path standing', () => {
    for (const slot of ['water-tower', 'river-rock', 'waterfall', 'street-lamp', 'crate', 'wall'])
      expect(flatPatch(slot, 'terrain')).toBeUndefined();
    // Not a character or a thing to collect, whatever it's called.
    expect(flatPatch('water', 'collectible')).toBeUndefined();
    expect(flatPatch('lava', 'enemy')).toBeUndefined();
  });

  it('draws a model of one in its own low proportions, never thinner than the patch', () => {
    const puddle = { x: 1, y: 0.1, z: 1 };
    expect(flatModelHeight(puddle, 90, 90, PATCH_HEIGHT.water)).toBeCloseTo(9);
    // A long box: as low as its shorter side asks for.
    expect(flatModelHeight(puddle, 300, 60, PATCH_HEIGHT.water)).toBeCloseTo(6);
    expect(flatModelHeight({ x: 1, y: 0.001, z: 1 }, 90, 90, PATCH_HEIGHT.water)).toBe(2);
    // A model that came out tall is no taller than its box is wide.
    expect(flatModelHeight({ x: 0.2, y: 1, z: 0.2 }, 90, 60, PATCH_HEIGHT.water)).toBe(60);
  });

  it('still collides as tall as before: a solid pond stops the hero at its edge', () => {
    expect(standingHeight('terrain', 180, 130)).toBe(360);
  });
});
