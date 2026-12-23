import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { facingTurn, FLAT_SHARE, FLAT_TURN, sideShare } from './facing.js';

const box = (x: number, y: number, z: number, at: [number, number, number] = [0, 0, 0]) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x, y, z));
  mesh.position.set(...at);
  return mesh;
};
const group = (...parts: THREE.Object3D[]) => new THREE.Group().add(...parts);
const degrees = (radians: number) => Math.round((radians * 180) / Math.PI);
const ON_FLOOR = { ground: true, flat: true };

describe('which way a moving model is turned', () => {
  it('knows a flat model by its surfaces, whatever its box says', () => {
    // A slice of toast in shoes as deep as half its width.
    const toast = group(
      box(1, 1, 0.18),
      box(0.25, 0.15, 0.5, [-0.25, -0.6, 0.1]),
      box(0.25, 0.15, 0.5, [0.25, -0.6, 0.1]),
    );
    expect(sideShare(toast)).toBeLessThan(FLAT_SHARE);
    for (const full of [
      box(1, 1, 0.7),
      box(0.6, 0.5, 1.4),
      new THREE.Mesh(new THREE.SphereGeometry()),
    ])
      expect(sideShare(group(full))).toBeGreaterThan(FLAT_SHARE);
    // Scaled as the view scales it, it's just as flat.
    toast.scale.setScalar(40);
    expect(sideShare(toast)).toBeLessThan(FLAT_SHARE);
    expect(sideShare(new THREE.Group())).toBe(1);
  });

  it('turns a full model all the way to where it is going', () => {
    const full = { ground: true, flat: false };
    expect(degrees(facingTurn({ vx: 100, vy: 0 }, 0, full))).toBe(90);
    expect(degrees(facingTurn({ vx: 0, vy: -100 }, 0, full))).toBe(180);
    expect(degrees(facingTurn({ vx: -100, vy: 0 }, 0, { ground: false, flat: false }))).toBe(-60);
  });

  it('never turns a flat one edge-on, whichever way it goes', () => {
    for (let angle = 0; angle < 360; angle += 5) {
      const heading = (angle * Math.PI) / 180;
      const velocity = { vx: Math.sin(heading) * 100, vy: Math.cos(heading) * 100 };
      const turn = facingTurn(velocity, 0, ON_FLOOR);
      expect(Math.abs(Math.cos(turn)), `${angle}`).toBeGreaterThanOrEqual(
        Math.cos(FLAT_TURN) - 1e-9,
      );
      // Still turned to the side it goes to.
      if (Math.abs(velocity.vx) > 1) expect(Math.sign(Math.sin(turn))).toBe(Math.sign(velocity.vx));
    }
    // Sideways shows its face; straight away shows its back.
    expect(degrees(facingTurn({ vx: 100, vy: 0 }, 0, ON_FLOOR))).toBe(50);
    expect(degrees(facingTurn({ vx: 0, vy: -100 }, 0, ON_FLOOR))).toBe(180);
    expect(degrees(facingTurn({ vx: 100, vy: 0 }, 0, { ground: false, flat: true }))).toBe(35);
  });

  it('keeps facing the way it was when it stops', () => {
    for (const ground of [true, false])
      expect(facingTurn({ vx: 5, vy: 5 }, 0.7, { ground, flat: true })).toBe(0.7);
  });
});
