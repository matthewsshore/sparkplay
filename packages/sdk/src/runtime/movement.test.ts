import { describe, expect, it } from 'vitest';
import {
  COYOTE_STEPS,
  FLYING_AIR_DRAG,
  FLYING_DEFAULTS,
  JUMP_BUFFER_STEPS,
  AUTO_RUNNER_DEFAULTS,
  MAX_FALL_SPEED,
  PLATFORMER_DEFAULTS,
  TAP_TO_MOVE_DEFAULTS,
  TOP_DOWN_DEFAULTS,
  autoRunnerVelocity,
  flyingVelocity,
  newMoverState,
  platformerVelocity,
  tapToMoveVelocity,
  topDownVelocity,
  type MoveInput,
  type MoverState,
} from './movement.js';

const none: MoveInput = {
  left: false,
  right: false,
  up: false,
  down: false,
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

describe('top-down', () => {
  const td = { type: 'top-down' } as const;

  it('moves in 8 directions with keys, diagonals no faster', () => {
    expect(topDownVelocity(td, player(), input({ up: true }))).toEqual({
      vx: 0,
      vy: -TOP_DOWN_DEFAULTS.speed,
    });
    const diag = topDownVelocity(td, player(), input({ down: true, left: true }));
    expect(Math.hypot(diag.vx, diag.vy)).toBeCloseTo(TOP_DOWN_DEFAULTS.speed);
    expect(diag.vx).toBeLessThan(0);
    expect(diag.vy).toBeGreaterThan(0);
  });

  it('walks toward a held finger and stops on it', () => {
    const v = topDownVelocity(
      { ...td, speed: 100 },
      player(),
      input({ pointer: { x: 300, y: 400 } }),
    );
    expect(v.vx).toBeCloseTo(0);
    expect(v.vy).toBeCloseTo(-100);
    const near = topDownVelocity(td, player(), input({ pointer: { x: 305, y: 605 } }));
    expect(near).toEqual({ vx: 0, vy: 0 });
  });

  it('stands still with no input and has no gravity', () => {
    expect(topDownVelocity(td, player({ vx: 50, vy: 50 }), none)).toEqual({ vx: 0, vy: 0 });
  });
});

describe('tap-to-move', () => {
  const ttm = { type: 'tap-to-move' } as const;

  it('walks to a tapped spot and stops exactly there', () => {
    const tap = input({ primaryPressed: true, pointer: { x: 300, y: 300 } });
    const tapped = tapToMoveVelocity(ttm, player(), tap, newMoverState());
    expect(tapped.vy).toBeCloseTo(-TAP_TO_MOVE_DEFAULTS.speed);
    expect(tapped.state.target).toEqual({ x: 300, y: 300 });
    // The finger is gone, but the target is remembered.
    const walking = tapToMoveVelocity(ttm, player({ y: 500 }), none, tapped.state);
    expect(walking.vy).toBeCloseTo(-TAP_TO_MOVE_DEFAULTS.speed);
    // Last step: slows to land exactly on the spot.
    const last = tapToMoveVelocity(ttm, player({ y: 302 }), none, tapped.state);
    expect(last.vy).toBeCloseTo(-2 * 60);
    const arrived = tapToMoveVelocity(ttm, player({ y: 300 }), none, tapped.state);
    expect(arrived).toMatchObject({ vx: 0, vy: 0, state: { target: null } });
  });

  it('moves directly with keys and forgets the target', () => {
    const state = { ...newMoverState(), target: { x: 0, y: 0 } };
    const keys = tapToMoveVelocity(ttm, player(), input({ right: true }), state);
    expect(keys).toMatchObject({ vx: TAP_TO_MOVE_DEFAULTS.speed, vy: 0, state: { target: null } });
  });
});

describe('auto-runner', () => {
  const run = { type: 'auto-runner' } as const;

  it('always runs right, even with no input', () => {
    expect(autoRunnerVelocity(run, player(), none, grounded).vx).toBe(AUTO_RUNNER_DEFAULTS.speed);
    expect(
      autoRunnerVelocity({ ...run, speed: 120 }, player(), input({ left: true }), grounded).vx,
    ).toBe(120);
  });

  it('jumps on any tap, keys or swipe up', () => {
    for (const i of [
      input({ primaryPressed: true, pointer: { x: 600, y: 1200 } }),
      input({ primaryPressed: true }),
      input({ upPressed: true }),
    ]) {
      expect(autoRunnerVelocity(run, player(), i, grounded).vy).toBe(
        -AUTO_RUNNER_DEFAULTS.jumpStrength,
      );
    }
  });
});
