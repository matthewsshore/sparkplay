import { describe, expect, it } from 'vitest';
import {
  COYOTE_STEPS,
  FLYING_AIR_DRAG,
  FLYING_DEFAULTS,
  JUMP_BUFFER_STEPS,
  MAX_FALL_SPEED,
  PLATFORMER_DEFAULTS,
  flyingVelocity,
  newMoverState,
  platformerVelocity,
  type MoveInput,
  type MoverState,
} from './movement.js';

const none: MoveInput = {
  left: false,
  right: false,
  upPressed: false,
  primaryPressed: false,
  pointer: null,
};
const input = (i: Partial<MoveInput>): MoveInput => ({ ...none, ...i });
const player = (p: Partial<{ x: number; y: number; vx: number; vy: number }> = {}) => ({
  x: 300,
  y: 600,
  height: 60,
  vx: 0,
  vy: 0,
  ...p,
});
const grounded: MoverState = { ...newMoverState(), grounded: true };

describe('flying', () => {
  const fly = { type: 'flying' } as const;

  it('falls with gravity, up to a top speed', () => {
    expect(flyingVelocity(fly, player(), none).vy).toBeCloseTo(FLYING_DEFAULTS.gravity / 60);
    expect(flyingVelocity(fly, player({ vy: MAX_FALL_SPEED }), none).vy).toBe(MAX_FALL_SPEED);
  });

  it('flaps up on primary or up', () => {
    expect(flyingVelocity(fly, player({ vy: 500 }), input({ primaryPressed: true })).vy).toBe(-420);
    expect(
      flyingVelocity({ ...fly, flapStrength: 600 }, player(), input({ upPressed: true })).vy,
    ).toBe(-600);
  });

  it('steers with keys', () => {
    expect(flyingVelocity(fly, player(), input({ left: true })).vx).toBe(-FLYING_DEFAULTS.speed);
    expect(flyingVelocity({ ...fly, speed: 100 }, player(), input({ right: true })).vx).toBe(100);
  });

  it('steers toward a touch, then drifts and slows down', () => {
    const touch = input({ primaryPressed: true, pointer: { x: 100, y: 0 } });
    const first = flyingVelocity(fly, player(), touch);
    expect(first).toMatchObject({ vx: -FLYING_DEFAULTS.speed, vy: -420 });
    const drift = flyingVelocity(fly, player({ vx: first.vx }), none);
    expect(drift.vx).toBeCloseTo(first.vx * FLYING_AIR_DRAG);
    expect(flyingVelocity(fly, player({ vx: 0.5 }), none).vx).toBe(0);
  });

  it('does not steer when touching just above the player', () => {
    expect(flyingVelocity(fly, player({ vx: 50 }), input({ pointer: { x: 305, y: 0 } })).vx).toBe(
      0,
    );
  });
});

describe('platformer', () => {
  const plat = { type: 'platformer' } as const;

  it('walks with keys or a finger held beside the hero', () => {
    expect(platformerVelocity(plat, player(), input({ right: true }), grounded).vx).toBe(
      PLATFORMER_DEFAULTS.speed,
    );
    expect(
      platformerVelocity(plat, player(), input({ pointer: { x: 100, y: 600 } }), grounded).vx,
    ).toBe(-260);
    expect(
      platformerVelocity(plat, player(), input({ pointer: { x: 305, y: 600 } }), grounded).vx,
    ).toBe(0);
  });

  it('jumps from the ground with up, primary (keys) or a tap above the hero', () => {
    for (const i of [
      input({ upPressed: true }),
      input({ primaryPressed: true }),
      input({ primaryPressed: true, pointer: { x: 300, y: 100 } }),
    ]) {
      expect(platformerVelocity(plat, player(), i, grounded).vy).toBe(
        -PLATFORMER_DEFAULTS.jumpStrength,
      );
    }
  });

  it('does not jump when a touch starts beside or below the hero', () => {
    const touch = input({ primaryPressed: true, pointer: { x: 500, y: 620 } });
    expect(platformerVelocity(plat, player(), touch, grounded).vy).toBeGreaterThan(0);
  });

  it('cannot jump in mid-air without double jump', () => {
    const air: MoverState = { ...newMoverState(), stepsInAir: COYOTE_STEPS + 1 };
    expect(
      platformerVelocity(plat, player({ vy: 100 }), input({ upPressed: true }), air).vy,
    ).toBeGreaterThan(0);
  });

  it('allows one double jump', () => {
    const air: MoverState = { ...newMoverState(), stepsInAir: 30 };
    const first = platformerVelocity(
      { ...plat, doubleJump: true },
      player({ vy: 100 }),
      input({ upPressed: true }),
      air,
    );
    expect(first.vy).toBe(-650);
    const second = platformerVelocity(
      { ...plat, doubleJump: true },
      player({ vy: 100 }),
      input({ upPressed: true }),
      first.state,
    );
    expect(second.vy).toBeGreaterThan(0);
  });

  it('still jumps just after walking off a ledge (coyote time)', () => {
    const justLeft: MoverState = { ...newMoverState(), stepsInAir: COYOTE_STEPS };
    expect(
      platformerVelocity(plat, player({ vy: 50 }), input({ upPressed: true }), justLeft).vy,
    ).toBe(-650);
  });

  it('remembers a jump pressed just before landing (jump buffer)', () => {
    const air: MoverState = { ...newMoverState(), stepsInAir: 30 };
    const pressed = platformerVelocity(plat, player({ vy: 300 }), input({ upPressed: true }), air);
    expect(pressed.state.jumpBuffer).toBe(JUMP_BUFFER_STEPS - 1);
    const landed = platformerVelocity(plat, player({ vy: 0 }), none, {
      ...pressed.state,
      grounded: true,
      stepsInAir: 0,
    });
    expect(landed.vy).toBe(-650);
  });
});
