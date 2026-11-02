/**
 * Enemy blocks: chase, shoot and waves. Pure helpers (the world owns the entities and the
 * seeded RNG), so each block is unit-tested on its own.
 */
import type { Behavior } from '@sparkplay/spec';
import { secondsToSteps } from './timers.js';

type Chase = Extract<Behavior, { type: 'chase' }>;
type Shoot = Extract<Behavior, { type: 'shoot' }>;
type Waves = Extract<Behavior, { type: 'waves' }>;

export const CHASE_DEFAULT_SPEED = 120;
export const SHOOT_DEFAULT_SPEED = 300;
/** Seconds before the first wave, and between waves, when `pause` isn't set. */
export const WAVES_DEFAULT_PAUSE = 3;
/** Seconds between copies in a wave when `every` isn't set. */
export const WAVES_DEFAULT_EVERY = 0.5;
/** Most entities a single waves block keeps alive (a safety cap). */
export const WAVES_MAX_ALIVE = 50;

interface Pos {
  x: number;
  y: number;
}

/** Velocity toward the player, or null when the player is out of `range` (or missing). */
export function chaseVelocity(behavior: Chase, from: Pos, player: Pos | undefined): Pos | null {
  if (!player) return null;
  const dx = player.x - from.x;
  const dy = player.y - from.y;
  const distance = Math.hypot(dx, dy);
  if (behavior.range !== undefined && distance > behavior.range) return null;
  if (distance < 1) return { x: 0, y: 0 };
  const speed = behavior.speed ?? CHASE_DEFAULT_SPEED;
  return { x: (dx / distance) * speed, y: (dy / distance) * speed };
}

/** Velocity for a new projectile: toward the player (default) or a fixed direction. */
export function aimVelocity(behavior: Shoot, from: Pos, player: Pos | undefined): Pos {
  const speed = behavior.speed ?? SHOOT_DEFAULT_SPEED;
  switch (behavior.aim ?? 'player') {
    case 'left':
      return { x: -speed, y: 0 };
    case 'right':
      return { x: speed, y: 0 };
    case 'up':
      return { x: 0, y: -speed };
    case 'down':
      return { x: 0, y: speed };
    case 'player': {
      if (!player) return { x: -speed, y: 0 };
      const dx = player.x - from.x;
      const dy = player.y - from.y;
      const d = Math.hypot(dx, dy) || 1;
      return { x: (dx / d) * speed, y: (dy / d) * speed };
    }
  }
}

/** Where a waves block is: which wave, how many sent in it, and when it acts next. */
export interface WavesState {
  wave: number;
  sent: number;
  nextStep: number;
  done: boolean;
}

export function newWavesState(behavior: Waves, step: number): WavesState {
  return {
    wave: 0,
    sent: 0,
    nextStep: step + secondsToSteps(behavior.pause ?? WAVES_DEFAULT_PAUSE),
    done: false,
  };
}

/**
 * Advances a waves block at `step`. Returns whether to send one copy now, and the new state.
 * Within a wave copies come every `every` seconds; after a wave it waits `pause` seconds; after
 * the last wave it starts again if `repeat`, otherwise it is done.
 */
export function wavesStep(
  behavior: Waves,
  state: WavesState,
  step: number,
): { send: boolean; state: WavesState } {
  if (state.done || step < state.nextStep) return { send: false, state };
  const wave = behavior.waves[state.wave]!;
  const sent = state.sent + 1;
  if (sent < wave.count) {
    return {
      send: true,
      state: { ...state, sent, nextStep: step + secondsToSteps(wave.every ?? WAVES_DEFAULT_EVERY) },
    };
  }
  // That was the last copy of this wave.
  const last = state.wave + 1 >= behavior.waves.length;
  if (last && !behavior.repeat) return { send: true, state: { ...state, sent, done: true } };
  return {
    send: true,
    state: {
      wave: last ? 0 : state.wave + 1,
      sent: 0,
      nextStep: step + secondsToSteps(behavior.pause ?? WAVES_DEFAULT_PAUSE),
      done: false,
    },
  };
}
