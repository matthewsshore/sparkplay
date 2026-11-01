/**
 * Player movement blocks. Each turns this step's input into the player's velocity; the world
 * then moves the player with `moveAndCollide`. Pure functions, so every block is unit-tested.
 */
import type { Behavior } from '@sparkplay/spec';
import type { Point } from './world.js';
import { STEP_SECONDS } from './loop.js';

type Flying = Extract<Behavior, { type: 'flying' }>;
type Platformer = Extract<Behavior, { type: 'platformer' }>;

export const FLYING_DEFAULTS = { flapStrength: 420, gravity: 900, speed: 240 } as const;
export const PLATFORMER_DEFAULTS = { speed: 260, jumpStrength: 650, gravity: 1500 } as const;

/** Fastest falling speed for gravity-based movement, in pixels per second. */
export const MAX_FALL_SPEED = 1200;
/** How much sideways drift a flyer keeps each step after a touch flap (air drag). */
export const FLYING_AIR_DRAG = 0.97;
/** Pointer closer than this (pixels, sideways) to the player doesn't steer it. */
export const POINTER_DEAD_ZONE = 12;
/** Steps after walking off a ledge during which a jump still works ("coyote time"). */
export const COYOTE_STEPS = 6;
/** Steps a jump press is remembered before landing ("jump buffer"). */
export const JUMP_BUFFER_STEPS = 6;

/** What movement blocks read from input for one step. */
export interface MoveInput {
  left: boolean;
  right: boolean;
  /** `up` started this step (key, d-pad or swipe up). */
  upPressed: boolean;
  /** `primary` started this step. */
  primaryPressed: boolean;
  /** Finger or mouse position (world pixels), or null. */
  pointer: Point | null;
}

/** Movement memory kept between steps. */
export interface MoverState {
  grounded: boolean;
  /** Steps since the player was last on the ground. */
  stepsInAir: number;
  /** Steps left in which a buffered jump press still counts (0 = none). */
  jumpBuffer: number;
  /** Air jumps used since leaving the ground. */
  airJumps: number;
}

export function newMoverState(): MoverState {
  return { grounded: false, stepsInAir: 0, jumpBuffer: 0, airJumps: 0 };
}

export interface PlayerBox {
  x: number;
  y: number;
  height: number;
  vx: number;
  vy: number;
}

/** -1, 0 or 1: which way the player wants to go sideways, from keys or a held pointer. */
function sideways(input: MoveInput, player: PlayerBox): number {
  const keys = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (keys !== 0 || !input.pointer) return keys;
  const dx = input.pointer.x - player.x;
  return Math.abs(dx) <= POINTER_DEAD_ZONE ? 0 : Math.sign(dx);
}

const fall = (vy: number, gravity: number) => Math.min(MAX_FALL_SPEED, vy + gravity * STEP_SECONDS);

/**
 * Flying (tap to flap): gravity pulls down; each `primary` or `up` press flaps up. Keys steer.
 * A touch flap also pushes toward the touch, and that drift fades with air drag.
 */
export function flyingVelocity(
  behavior: Flying,
  player: PlayerBox,
  input: MoveInput,
): { vx: number; vy: number } {
  const flap = behavior.flapStrength ?? FLYING_DEFAULTS.flapStrength;
  const gravity = behavior.gravity ?? FLYING_DEFAULTS.gravity;
  const speed = behavior.speed ?? FLYING_DEFAULTS.speed;

  let vy = fall(player.vy, gravity);
  if (input.primaryPressed || input.upPressed) vy = -flap;

  const direction = sideways(input, player);
  let vx: number;
  if (direction !== 0) vx = direction * speed;
  else if (input.pointer)
    vx = 0; // Touching right above or below the player.
  else vx = Math.abs(player.vx) < 1 ? 0 : player.vx * FLYING_AIR_DRAG; // Drift fades.
  return { vx, vy };
}

/**
 * Platformer: walk with left/right (or by holding a finger beside the hero), jump with
 * `up`/`primary` on keys and gamepad, a swipe up, or a tap above the hero. Includes coyote
 * time, jump buffering and an optional double jump. Returns the new velocity and memory.
 */
export function platformerVelocity(
  behavior: Platformer,
  player: PlayerBox,
  input: MoveInput,
  state: MoverState,
): { vx: number; vy: number; state: MoverState } {
  const speed = behavior.speed ?? PLATFORMER_DEFAULTS.speed;
  const jump = behavior.jumpStrength ?? PLATFORMER_DEFAULTS.jumpStrength;
  const gravity = behavior.gravity ?? PLATFORMER_DEFAULTS.gravity;
  const next = { ...state };

  // A touch only jumps when it starts above the hero; elsewhere it just walks.
  const top = player.y - player.height / 2;
  const touchJump = input.primaryPressed && input.pointer !== null && input.pointer.y < top;
  const keyJump = input.upPressed || (input.primaryPressed && input.pointer === null);
  if (touchJump || keyJump) next.jumpBuffer = JUMP_BUFFER_STEPS;

  // Gravity always pulls, so a grounded player keeps touching the ground (and walks off ledges).
  let vy = fall(state.grounded ? 0 : player.vy, gravity);
  const canGroundJump = state.grounded || state.stepsInAir <= COYOTE_STEPS;
  if (next.jumpBuffer > 0) {
    if (canGroundJump && player.vy >= 0) {
      vy = -jump;
      next.jumpBuffer = 0;
      next.stepsInAir = COYOTE_STEPS + 1; // No second coyote jump.
    } else if (behavior.doubleJump && next.airJumps < 1 && (touchJump || keyJump)) {
      vy = -jump;
      next.jumpBuffer = 0;
      next.airJumps++;
    } else {
      next.jumpBuffer--;
    }
  }
  return { vx: sideways(input, player) * speed, vy, state: next };
}

/** Updates movement memory after the player moved. */
export function afterMove(state: MoverState, onGround: boolean): MoverState {
  return onGround
    ? { ...state, grounded: true, stepsInAir: 0, airJumps: 0 }
    : { ...state, grounded: false, stepsInAir: state.stepsInAir + 1 };
}
