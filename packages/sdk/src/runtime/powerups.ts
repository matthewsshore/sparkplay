/**
 * Power-up effects. Timed effects last `seconds` (default 6); `extra-life` is instant.
 * Movement boosts work by scaling the player's movement settings for that step.
 */
import type { Behavior } from '@sparkplay/spec';
import {
  AUTO_RUNNER_DEFAULTS,
  FLYING_DEFAULTS,
  PLATFORMER_DEFAULTS,
  TAP_TO_MOVE_DEFAULTS,
  TOP_DOWN_DEFAULTS,
} from './movement.js';

export type PowerUpEffect = Extract<Behavior, { type: 'power-up' }>['effect'];
export type TimedEffect = Exclude<PowerUpEffect, 'extra-life'>;

export const POWER_UP_DEFAULT_SECONDS = 6;
export const SPEED_BOOST = 1.5;
export const JUMP_BOOST = 1.3;
/** Collectibles this close (pixels) fly to a player with a magnet. */
export const MAGNET_RANGE = 240;
export const MAGNET_SPEED = 500;
/** Most lives a game can have (extra lives stop here). */
export const MAX_LIVES = 10;

type Movement = Extract<
  Behavior,
  { type: 'flying' | 'platformer' | 'top-down' | 'auto-runner' | 'tap-to-move' }
>;

/** The player's movement settings with active boosts applied. */
export function boostMovement<M extends Movement>(
  behavior: M,
  effects: ReadonlySet<TimedEffect>,
): M {
  const speed = effects.has('speed') ? SPEED_BOOST : 1;
  const jump = effects.has('big-jump') ? JUMP_BOOST : 1;
  if (speed === 1 && jump === 1) return behavior;
  switch (behavior.type) {
    case 'flying':
      return {
        ...behavior,
        speed: (behavior.speed ?? FLYING_DEFAULTS.speed) * speed,
        flapStrength: (behavior.flapStrength ?? FLYING_DEFAULTS.flapStrength) * jump,
      };
    case 'platformer':
      return {
        ...behavior,
        speed: (behavior.speed ?? PLATFORMER_DEFAULTS.speed) * speed,
        jumpStrength: (behavior.jumpStrength ?? PLATFORMER_DEFAULTS.jumpStrength) * jump,
      };
    case 'auto-runner':
      return {
        ...behavior,
        speed: (behavior.speed ?? AUTO_RUNNER_DEFAULTS.speed) * speed,
        jumpStrength: (behavior.jumpStrength ?? AUTO_RUNNER_DEFAULTS.jumpStrength) * jump,
      };
    case 'top-down':
      return { ...behavior, speed: (behavior.speed ?? TOP_DOWN_DEFAULTS.speed) * speed };
    case 'tap-to-move':
      return { ...behavior, speed: (behavior.speed ?? TAP_TO_MOVE_DEFAULTS.speed) * speed };
  }
  return behavior;
}
