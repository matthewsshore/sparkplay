import * as THREE from 'three';
import { MOTIONS } from '@sparkplay/spec';
import { describe, expect, it } from 'vitest';
import { HOP_LIFT, motionPose } from './motion.js';
import { onFeet } from './view.js';

const STILL = { vx: 0, vy: 0 };
const WALK = { vx: 110, vy: 0 };
/** Two seconds of poses, 60 a second. */
const poses = (
  motion: (typeof MOTIONS)[number],
  velocity: { vx: number; vy: number },
  ground = true,
) => Array.from({ length: 120 }, (_, i) => motionPose(motion, i / 60, 3, velocity, ground));
const range = (values: number[]) => Math.max(...values) - Math.min(...values);

describe('moving a model in code', () => {
  it('is the same for the same moment, and differs between neighbours', () => {
    for (const motion of MOTIONS) {
      expect(motionPose(motion, 1.25, 7, WALK, true)).toEqual(
        motionPose(motion, 1.25, 7, WALK, true),
      );
      expect(motionPose(motion, 1.25, 7, WALK, true)).not.toEqual(
        motionPose(motion, 1.25, 8, WALK, true),
      );
    }
  });

  it('hops along when it walks and only breathes when it stands', () => {
    const lifts = poses('hop', WALK).map((p) => p.lift);
    expect(range(lifts)).toBeGreaterThan(HOP_LIFT * 0.9);
    expect(Math.max(...lifts)).toBeLessThanOrEqual(HOP_LIFT);
    expect(Math.min(...lifts)).toBeGreaterThanOrEqual(0);
    const still = poses('hop', STILL);
    expect(Math.max(...still.map((p) => p.lift))).toBe(0);
    expect(range(still.map((p) => p.stretch))).toBeGreaterThan(0.02);
  });

  it('bobs off the ground all the time, and slithers from side to side on it', () => {
    const floating = poses('bob', STILL).map((p) => p.lift);
    expect(Math.min(...floating)).toBeGreaterThan(0);
    expect(range(floating)).toBeGreaterThan(0.05);
    const crawl = poses('slither', WALK);
    expect(crawl.every((p) => p.lift === 0)).toBe(true);
    expect(range(crawl.map((p) => p.yaw))).toBeGreaterThan(0.5);
  });

  it('rolls on wheels: never off the ground, never squashed, only shaking a little', () => {
    const drive = poses('roll', WALK);
    expect(drive.every((p) => p.lift === 0 && p.yaw === 0)).toBe(true);
    expect(range(drive.map((p) => p.stretch))).toBeLessThan(0.03);
    expect(range(drive.map((p) => p.stretch))).toBeGreaterThan(0.01);
    expect(Math.max(...drive.map((p) => Math.abs(p.pitch)))).toBeLessThan(0.1);
    // A jump side-on: nose up, then nose down.
    expect(motionPose('roll', 1, 3, { vx: 200, vy: -400 }, false).pitch).toBeLessThan(0);
    expect(motionPose('roll', 1, 3, { vx: 200, vy: 400 }, false).pitch).toBeGreaterThan(0);
  });

  it("counts up and down as walking on a floor, and as a jump side-on (which isn't hopped)", () => {
    const up = { vx: 0, vy: -200 };
    expect(range(poses('hop', up, true).map((p) => p.lift))).toBeGreaterThan(0.1);
    expect(poses('hop', { vx: 200, vy: -400 }, false).every((p) => p.lift === 0)).toBe(true);
  });

  it('stands on its feet in its own proportions, inside its box', () => {
    // A long, low snail whose origin is nowhere near its feet.
    const snail = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4));
    snail.position.set(5, 9, -3);
    const { object, feet } = onFeet(snail);
    const box = new THREE.Box3().setFromObject(object);
    expect(box.min.y).toBeCloseTo(-0.5);
    const size = box.getSize(new THREE.Vector3());
    expect([size.x, size.y, size.z].map((n) => Number(n.toFixed(3)))).toEqual([0.5, 0.25, 1]);
    // Squashed, its feet stay put.
    feet.scale.set(1.1, 0.8, 1.1);
    expect(new THREE.Box3().setFromObject(object).min.y).toBeCloseTo(-0.5);
  });
});
