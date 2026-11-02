import { describe, expect, it } from 'vitest';
import { isStanding, moveAndCollide, type SolidBox } from './physics.js';

const bounds = { width: 1000, height: 1000 };
const box = (x: number, y: number) => ({ x, y, width: 40, height: 40 });
const solid = (x: number, y: number, w: number, h: number, oneWay = false): SolidBox => ({
  x,
  y,
  width: w,
  height: h,
  oneWay,
});
const floor = solid(500, 500, 400, 20); // Top at y = 490.

describe('moveAndCollide', () => {
  it('moves freely with nothing in the way', () => {
    expect(moveAndCollide(box(100, 100), 30, -20, [], bounds)).toEqual({
      x: 130,
      y: 80,
      onGround: false,
      hitCeiling: false,
      hitWall: false,
    });
  });

  it('lands on top of a solid', () => {
    const r = moveAndCollide(box(500, 460), 0, 25, [floor], bounds);
    expect(r).toMatchObject({ y: 470, onGround: true });
  });

  it('does not tunnel through a thin platform at high speed', () => {
    const thin = solid(500, 500, 400, 4);
    const r = moveAndCollide(box(500, 400), 0, 300, [thin], bounds);
    expect(r).toMatchObject({ y: 478, onGround: true });
  });

  it('bumps its head on a solid above', () => {
    const r = moveAndCollide(box(500, 540), 0, -30, [floor], bounds);
    expect(r).toMatchObject({ y: 530, hitCeiling: true });
  });

  it('stops at walls', () => {
    const wall = solid(200, 100, 20, 200);
    const r = moveAndCollide(box(150, 100), 40, 0, [wall], bounds);
    expect(r).toMatchObject({ x: 170, hitWall: true });
  });

  it('jumps up through one-way platforms and lands on them', () => {
    const platform = solid(500, 500, 400, 20, true);
    expect(moveAndCollide(box(500, 540), 0, -60, [platform], bounds)).toMatchObject({
      y: 480,
      hitCeiling: false,
    });
    expect(moveAndCollide(box(500, 460), 0, 25, [platform], bounds)).toMatchObject({
      y: 470,
      onGround: true,
    });
    // Walls don't apply to one-way platforms.
    expect(moveAndCollide(box(270, 500), 20, 0, [platform], bounds).hitWall).toBe(false);
  });

  it('never traps a box that starts inside a solid', () => {
    const r = moveAndCollide(box(500, 500), 10, 10, [floor], bounds);
    expect(r).toMatchObject({ x: 510, y: 510 });
  });

  it('keeps the box inside the world; the bottom edge is ground', () => {
    expect(moveAndCollide(box(30, 30), -50, -50, [], bounds)).toMatchObject({
      x: 20,
      y: 20,
      hitWall: true,
      hitCeiling: true,
    });
    expect(moveAndCollide(box(500, 970), 0, 30, [], bounds)).toMatchObject({
      y: 980,
      onGround: true,
    });
  });
});

describe('isStanding', () => {
  it('is true on a solid or the bottom edge', () => {
    expect(isStanding(box(500, 470), [floor], bounds)).toBe(true);
    expect(isStanding(box(500, 460), [floor], bounds)).toBe(false);
    expect(isStanding(box(800, 470), [floor], bounds)).toBe(false);
    expect(isStanding(box(500, 980), [], bounds)).toBe(true);
  });
});
