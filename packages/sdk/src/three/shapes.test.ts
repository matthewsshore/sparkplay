import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { depthFor, shapeGeometry, UNIT } from './shapes.js';

describe('3D shapes', () => {
  it('a 64-pixel tile is one unit', () => {
    expect(64 * UNIT).toBe(1);
  });

  it('every placeholder shape fits a unit box', () => {
    for (const shape of ['rect', 'circle', 'triangle', 'star', 'diamond'] as const) {
      const geometry = shapeGeometry(shape);
      geometry.computeBoundingBox();
      const size = geometry.boundingBox!.getSize(new THREE.Vector3());
      for (const axis of [size.x, size.y, size.z]) {
        expect(axis, shape).toBeGreaterThan(0.5);
        expect(axis, shape).toBeLessThanOrEqual(1.0001);
      }
    }
  });

  it('ground is chunky; other things are about as deep as they are wide', () => {
    expect(depthFor('terrain', 64, 64)).toBe(128);
    expect(depthFor('hero', 56, 64)).toBe(56);
  });
});
