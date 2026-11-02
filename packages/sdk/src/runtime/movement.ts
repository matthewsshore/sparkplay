/**
 * Player movement blocks. Each turns this step's input into the player's velocity; the world
 * then moves the player with `moveAndCollide`. Pure functions, so every block is unit-tested.
 */
import type { Behavior } from '@sparkplay/spec';
import type { Point } from './world.js';
import { STEP_SECONDS } from './loop.js';

type Flying = Extract<Behavior, { type: 'flying' }>;
type Platformer = Extract<Behavior, { type: 'platformer' }>;
type TopDown = Extract<Behavior, { type: 'top-down' }>;
type TapToMove = Extract<Behavior, { type: 'tap-to-move' }>;
type AutoRunner = Extract<Behavior, { type: 'auto-runner' }>;

export const FLYING_DEFAULTS = { flapStrength: 420, gravity: 900, speed: 240 } as const;
export const PLATFORMER_DEFAULTS = { speed: 260, jumpStrength: 650, gravity: 1500 } as const;
export const TOP_DOWN_DEFAULTS = { speed: 260 } as const;
export const TAP_TO_MOVE_DEFAULTS = { speed: 300 } as const;
export const AUTO_RUNNER_DEFAULTS = { speed: 300, jumpStrength: 650, gravity: 1500 } as const;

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
  up: boolean;
  down: boolean;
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
  /** Where a tap-to-move player is walking to, or null. */
  target: Point | null;
}

export function newMoverState(): MoverState {
  return { grounded: false, stepsInAir: 0, jumpBuffer: 0, airJumps: 0, target: null };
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

interface JumpParams {
  jumpStrength: number;
  gravity: number;
  doubleJump: boolean;
  /** Sideways speed this step (already decided by the caller). */
  vx: number;
  /** True if a touch anywhere jumps (auto-runner); false if only a touch above the hero. */
  touchAnywhereJumps: boolean;
}

/** Shared by platformer and auto-runner: gravity, jumps, coyote time, jump buffer. */
function jumpingVelocity(
  params: JumpParams,
  player: PlayerBox,
  input: MoveInput,
  state: MoverState,
): { vx: number; vy: number; state: MoverState } {
  const next = { ...state };
  const top = player.y - player.height / 2;
  const touch = input.primaryPressed && input.pointer !== null;
  const touchJump = touch && (params.touchAnywhereJumps || input.pointer!.y < top);
  const keyJump = input.upPressed || (input.primaryPressed && input.pointer === null);
  if (touchJump || keyJump) next.jumpBuffer = JUMP_BUFFER_STEPS;

  // Gravity always pulls, so a grounded player keeps touching the ground (and walks off ledges).
  let vy = fall(state.grounded ? 0 : player.vy, params.gravity);
  const canGroundJump = state.grounded || state.stepsInAir <= COYOTE_STEPS;
  if (next.jumpBuffer > 0) {
    if (canGroundJump && player.vy >= 0) {
      vy = -params.jumpStrength;
      next.jumpBuffer = 0;
      next.stepsInAir = COYOTE_STEPS + 1; // No second coyote jump.
    } else if (params.doubleJump && next.airJumps < 1 && (touchJump || keyJump)) {
      vy = -params.jumpStrength;
      next.jumpBuffer = 0;
      next.airJumps++;
    } else {
      next.jumpBuffer--;
    }
  }
  return { vx: params.vx, vy, state: next };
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
  return jumpingVelocity(
    {
      jumpStrength: behavior.jumpStrength ?? PLATFORMER_DEFAULTS.jumpStrength,
      gravity: behavior.gravity ?? PLATFORMER_DEFAULTS.gravity,
      doubleJump: behavior.doubleJump ?? false,
      vx: sideways(input, player) * speed,
      touchAnywhereJumps: false,
    },
    player,
    input,
    state,
  );
}

/**
 * Auto-runner: always runs right at `speed`; jump with `up`/`primary`, a swipe up, or a tap
 * anywhere (there is no walking, so every tap means jump).
 */
export function autoRunnerVelocity(
  behavior: AutoRunner,
  player: PlayerBox,
  input: MoveInput,
  state: MoverState,
): { vx: number; vy: number; state: MoverState } {
  return jumpingVelocity(
    {
      jumpStrength: behavior.jumpStrength ?? AUTO_RUNNER_DEFAULTS.jumpStrength,
      gravity: behavior.gravity ?? AUTO_RUNNER_DEFAULTS.gravity,
      doubleJump: false,
      vx: behavior.speed ?? AUTO_RUNNER_DEFAULTS.speed,
      touchAnywhereJumps: true,
    },
    player,
    input,
    state,
  );
}

/** Velocity toward `target` at `speed`, slowing on the last step so it stops exactly there. */
function toward(
  player: PlayerBox,
  target: Point,
  speed: number,
): { vx: number; vy: number; arrived: boolean } {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.5) return { vx: 0, vy: 0, arrived: true };
  const v = Math.min(speed, distance / STEP_SECONDS);
  return { vx: (dx / distance) * v, vy: (dy / distance) * v, arrived: false };
}

/** Key/d-pad/stick direction as a vector of length 1 (or 0), so diagonals aren't faster. */
function keyDirection(input: MoveInput): { x: number; y: number } {
  const x = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const y = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const length = Math.hypot(x, y);
  return length === 0 ? { x: 0, y: 0 } : { x: x / length, y: y / length };
}

/**
 * Top-down: move in 8 directions with keys, d-pad or stick, or walk toward a held finger
 * (drag). No gravity.
 */
export function topDownVelocity(
  behavior: TopDown,
  player: PlayerBox,
  input: MoveInput,
): { vx: number; vy: number } {
  const speed = behavior.speed ?? TOP_DOWN_DEFAULTS.speed;
  const keys = keyDirection(input);
  if (keys.x !== 0 || keys.y !== 0) return { vx: keys.x * speed, vy: keys.y * speed };
  if (!input.pointer) return { vx: 0, vy: 0 };
  if (Math.hypot(input.pointer.x - player.x, input.pointer.y - player.y) <= POINTER_DEAD_ZONE) {
    return { vx: 0, vy: 0 };
  }
  const { vx, vy } = toward(player, input.pointer, speed);
  return { vx, vy };
}

/**
 * Tap-to-move: a tap (or a held finger) sets a target, and the player walks there and stops.
 * Keys, d-pad and stick move it directly and cancel the target.
 */
export function tapToMoveVelocity(
  behavior: TapToMove,
  player: PlayerBox,
  input: MoveInput,
  state: MoverState,
): { vx: number; vy: number; state: MoverState } {
  const speed = behavior.speed ?? TAP_TO_MOVE_DEFAULTS.speed;
  const keys = keyDirection(input);
  if (keys.x !== 0 || keys.y !== 0) {
    return { vx: keys.x * speed, vy: keys.y * speed, state: { ...state, target: null } };
  }
  const target = input.pointer ? { x: input.pointer.x, y: input.pointer.y } : state.target;
  if (!target) return { vx: 0, vy: 0, state };
  const move = toward(player, target, speed);
  return { vx: move.vx, vy: move.vy, state: { ...state, target: move.arrived ? null : target } };
}

/** Updates movement memory after the player moved. */
export function afterMove(state: MoverState, onGround: boolean): MoverState {
  return onGround
    ? { ...state, grounded: true, stepsInAir: 0, airJumps: 0 }
    : { ...state, grounded: false, stepsInAir: state.stepsInAir + 1 };
}
