import { describe, expect, it } from 'vitest';
import type { WorldLayout } from '@sparkplay/spec';
import {
  edgePoints,
  PATH_WIDTH,
  pathX,
  placeThings,
  RINGS,
  surfaceAt,
  surround,
  WATER_LEVEL,
} from './surround.js';
import { drawSurround } from './surround-draw.js';
import * as THREE from 'three';

const size = { width: 720, height: 1280 };
const layout: WorldLayout = {
  far: 'cliffs',
  left: 'hills',
  right: 'river',
  land: '#6fae3c',
  path: 'ground',
  waterfall: 'right',
  things: [
    { slot: 'tower', height: 460, at: ['far'], count: 1 },
    { slot: 'tree', height: 300, at: ['left', 'far', 'right'], count: 9 },
    { slot: 'flower', height: 45, at: ['left', 'far'], count: 8 },
  ],
};
const land = surround(layout, size, 'game');
const side = (outX: number, outY: number) =>
  edgePoints(size).filter((e) => e.outX === outX && e.outY === outY);

describe('surround', () => {
  it('meets the flat play area all the way round, with no gap', () => {
    for (const e of edgePoints(size)) {
      const p = land.at(e, 0);
      expect([p.x, p.y]).toEqual([e.x, e.y]);
      expect(Math.abs(p.h)).toBe(0);
    }
  });

  it('gives each side its own land', () => {
    const left = side(-1, 0)[9]!;
    const right = side(1, 0)[9]!;
    expect(surfaceAt(land, left, 1700).h).toBeGreaterThan(100);
    expect(surfaceAt(land, right, 300).h).toBeLessThan(WATER_LEVEL);
    expect(surfaceAt(land, right, 900).h).toBeGreaterThan(60); // The far bank.
    // The near side stays low: the camera is there.
    for (const e of side(0, 1)) for (const d of RINGS) expect(land.at(e, d).h).toBeLessThan(20);
  });

  it('is the same every time, and different for another game', () => {
    const place = (name: string) => placeThings(layout, size, name);
    expect(place('game')).toEqual(place('game'));
    expect(place('game')).not.toEqual(place('other'));
  });

  it('stands things outside the play area, dry, off the path and out of the camera’s way', () => {
    const placed = placeThings(layout, size, 'game');
    expect(placed.length).toBeGreaterThanOrEqual(16);
    for (const p of placed) {
      const outside = p.x < 0 || p.x > size.width || p.y < 0;
      expect(outside, p.slot).toBe(true);
      expect(p.y).toBeLessThan(size.height);
      expect(p.h).toBeGreaterThanOrEqual(0);
      if (p.slot !== 'tower' && p.y < 0)
        expect(Math.abs(p.x - pathX(size, p.y))).toBeGreaterThanOrEqual(PATH_WIDTH / 2);
    }
  });

  it('stands the landmark where the path leads', () => {
    const tower = placeThings(layout, size, 'game').find((p) => p.slot === 'tower')!;
    expect(Math.abs(tower.x - pathX(size, tower.y))).toBeLessThan(150);
  });
});

describe('drawSurround', () => {
  const sides = ['hills', 'cliffs', 'river', 'water', 'drop'] as const;
  it.each(sides)('draws %s with no broken points', (far) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    const group = drawSurround({
      layout: { ...layout, far, left: far, waterfall: 'far' },
      size,
      name: 'game',
      land: null,
      repeat: 160,
      shade: '#ffffff',
      ground: null,
      groundRepeat: 160,
      model: (slot) => (slot === 'flower' ? undefined : box),
    });
    group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const name of ['position', 'color', 'uv'])
        for (const v of mesh.geometry.getAttribute(name)?.array ?? [])
          expect(Number.isFinite(v)).toBe(true);
    });
    // A thing with no model is left out.
    expect(group.children.filter((c) => c instanceof THREE.InstancedMesh)).toHaveLength(
      far === 'water' || far === 'drop' ? 1 : 2,
    );
  });
});
