/**
 * Win and lose conditions. Pure functions over the scene's progress, so the rules block is
 * easy to test and to explain to the coder agent.
 */
import type { Rules, WinRule } from '@sparkplay/spec';
import { secondsToSteps } from './timers.js';

export type GameStatus = 'playing' | 'won' | 'lost' | 'peek-over';
/** Why a sneak peek ended: its time ran out, or the first level was finished. */
export type PeekEndReason = 'time' | 'level-done';
export type LoseReason = 'out-of-lives' | 'time-up' | 'hazard' | 'script';

/**
 * How long the player can't be hurt again after losing a life, in game seconds: time for a
 * young kid to see what happened and move away.
 */
export const HIT_INVULNERABLE_SECONDS = 2;

/** How long the push away from whatever hurt the player lasts, in game seconds. */
export const KNOCKBACK_SECONDS = 0.25;
/** How far the push carries the player past the thing that hurt it, in world pixels. */
export const KNOCKBACK_CLEARANCE = 48;
/**
 * How far a chaser that hurt the player is pushed back the other way, as a share of the
 * player's push. It then holds still until the player can be hurt again.
 */
export const CHASER_KNOCKBACK = 0.5;
/** How fast a hurt player bounces up in side-on games (pixels per second). */
export const KNOCKBACK_BOUNCE = 380;

/** What the player has done in the current scene (score and lives last the whole game). */
export interface SceneProgress {
  /** Steps since the scene started. */
  sceneSteps: number;
  score: number;
  /** Copies collected in this scene, by entity name. */
  collected: Readonly<Record<string, number>>;
  /** Copies defeated in this scene, by entity name. */
  defeated: Readonly<Record<string, number>>;
  /** True once the player touched the scene's `reach-goal` target. */
  goalReached: boolean;
}

/** True when the win rule is met. */
export function isWinMet(win: WinRule, progress: SceneProgress): boolean {
  switch (win.type) {
    case 'collect':
      return (progress.collected[win.entity] ?? 0) >= win.count;
    case 'defeat':
      return (progress.defeated[win.entity] ?? 0) >= win.count;
    case 'reach-goal':
      return progress.goalReached;
    case 'survive':
      return progress.sceneSteps >= secondsToSteps(win.seconds);
    case 'score':
      return progress.score >= win.points;
    case 'just-play':
      // No winning: the scene goes on (a script's `win()` can still end it).
      return false;
  }
}

/** Why the game is lost by the rules (running out of lives or time), or null. */
export function loseReason(
  rules: Rules,
  progress: SceneProgress,
  lives: number | null,
): LoseReason | null {
  if (lives !== null && lives <= 0) return 'out-of-lives';
  if (rules.timeLimit !== undefined && progress.sceneSteps >= secondsToSteps(rules.timeLimit)) {
    return 'time-up';
  }
  return null;
}
