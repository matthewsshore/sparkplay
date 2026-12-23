/**
 * Moving a model in code (3D games): a creature whose body has no rig (a toaster, a snail, a lava
 * blob) hops, bobs or slithers, and something on wheels rolls, instead of sliding along like a statue. The slot's `motion` in the
 * manifest says which. A pure function of the game's clock and the entity's speed, so the same
 * moment is always drawn the same way. Drawing only: the box, the rules and the state don't move.
 */
import type { Motion } from '@sparkplay/spec';

/** How a model is posed around its feet, in shares of its own height (lift) and radians. */
export interface MotionPose {
  /** How far its feet are off the ground, as a share of its height. */
  lift: number;
  /** Stretched up (more than 1) or squashed (less); its sides do the opposite. */
  stretch: number;
  /** Leaning forward (the way it faces). */
  pitch: number;
  /** Turned left and right. */
  yaw: number;
  /** Tipped from side to side. */
  roll: number;
}

/** How fast a creature goes before it moves in full (world pixels per second). */
const FULL_SPEED = 60;
/** Faster than this up or down side-on, it's in the air (as `clipFor` picks jump and fall). */
const RISING = -60;
const FALLING = 120;
/** The highest a hop goes, as a share of the creature's height. */
export const HOP_LIFT = 0.18;
/** Hops per second. */
const HOPS = 2.2;

/**
 * The pose of entity `id` at `seconds` on the game's clock. `vy` counts as jumping or falling
 * side-on only; on the floor of a walk-around game (`ground`) it's part of walking.
 */
export function motionPose(
  motion: Motion,
  seconds: number,
  id: number,
  velocity: { vx: number; vy: number },
  ground: boolean,
): MotionPose {
  const speed = ground ? Math.hypot(velocity.vx, velocity.vy) : Math.abs(velocity.vx);
  const go = Math.min(1, speed / FULL_SPEED);
  // Each one in its own phase, so a row of them doesn't move in lockstep.
  const t = seconds + id * 0.37;
  const breath = Math.sin(t * 2.6);
  if (motion === 'bob')
    return {
      lift: 0.08 + 0.05 * breath,
      stretch: 1,
      pitch: 0.16 * go,
      yaw: 0,
      roll: 0.07 * Math.sin(t * 1.7),
    };
  const air = !ground && (velocity.vy < RISING || velocity.vy > FALLING);
  // Something on wheels doesn't stretch: its nose goes up, then down.
  if (air && motion === 'roll')
    return { lift: 0, stretch: 1, pitch: velocity.vy < 0 ? -0.2 : 0.2, yaw: 0, roll: 0 };
  // In the air the jump itself lifts it: it only stretches.
  if (air) return { lift: 0, stretch: 1.1, pitch: 0, yaw: 0, roll: 0 };
  if (motion === 'roll') {
    // Wheels stay on the ground: the body only shakes a little on its springs, more as it goes.
    const shake = Math.sin(t * 23) * (0.3 + 0.7 * go);
    return {
      lift: 0,
      stretch: 1 + 0.012 * shake,
      // Leaning back as it drives off.
      pitch: -0.05 * go + 0.01 * go * Math.sin(t * 9),
      yaw: 0,
      roll: 0.02 * go * Math.sin(t * 6),
    };
  }
  const idle = 1 + 0.025 * breath * (1 - go);
  if (motion === 'slither') {
    const wave = t * 7;
    return {
      lift: 0,
      // Bunches up and reaches out as it goes.
      stretch: idle + 0.09 * go * Math.sin(wave * 2),
      pitch: 0,
      yaw: 0.3 * go * Math.sin(wave),
      roll: 0.06 * go * Math.cos(wave),
    };
  }
  const up = Math.abs(Math.sin(t * Math.PI * HOPS));
  return {
    lift: HOP_LIFT * go * up,
    // Squashed as it lands, stretched at the top.
    stretch: idle + go * (0.2 * up - 0.12),
    pitch: 0.1 * go * Math.cos(t * Math.PI * HOPS * 2),
    yaw: 0,
    roll: 0,
  };
}
