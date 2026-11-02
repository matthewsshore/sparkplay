/**
 * The `patrol` block: back and forth along one axis, centered on where the entity spawned.
 * Pure, so it is unit-tested; the world applies the velocity it returns.
 */
import type { Behavior } from '@sparkplay/spec';
import { STEP_SECONDS } from './loop.js';

type Patrol = Extract<Behavior, { type: 'patrol' }>;

export const PATROL_DEFAULT_SPEED = 100;

export interface PatrolState {
  /** Center of the patrol (the spawn position on the patrol axis). */
  origin: number;
  /** 1 = toward larger x/y, -1 = toward smaller. */
  dir: 1 | -1;
}

/**
 * Velocity along the patrol axis for this step. Turns around before it would pass either end
 * (`origin ± distance / 2`), so it never leaves its path.
 */
export function patrolVelocity(
  behavior: Patrol,
  position: number,
  state: PatrolState,
): { velocity: number; state: PatrolState } {
  const speed = behavior.speed ?? PATROL_DEFAULT_SPEED;
  const half = behavior.distance / 2;
  let dir = state.dir;
  const next = position + dir * speed * STEP_SECONDS;
  if (dir > 0 && next > state.origin + half) dir = -1;
  else if (dir < 0 && next < state.origin - half) dir = 1;
  return { velocity: dir * speed, state: { origin: state.origin, dir } };
}
