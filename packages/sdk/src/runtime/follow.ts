/**
 * The follow block: a pet or a friend that goes along with the player. Pure helpers (the world
 * owns the entities and remembers each leader's heading), so the block is unit-tested on its own.
 *
 * A follower keeps `distance` pixels behind its leader (the player, or the follower ahead of it
 * in a line), easing in so it never overshoots, always fast enough to keep up, and hopping back
 * to its place when it falls far behind (a teleport, a respawn, a new scene). It never blocks,
 * hurts or collects anything. Everything is plain arithmetic on the game state: no randomness,
 * so a replay draws the pet in the same place.
 */
import type { Behavior } from '@sparkplay/spec';

type Follow = Extract<Behavior, { type: 'follow' }>;

export const FOLLOW_DEFAULT_DISTANCE = 70;
export const FOLLOW_DEFAULT_SPEED = 360;
/** How quickly it closes the gap: its speed is the gap times this (per second), up to its top speed. */
export const FOLLOW_EASE = 4;
/** Closer than this (pixels) to its place, it stands still. */
export const FOLLOW_SETTLE = 4;
/** It always moves at least this much faster than its leader, so it can't be left behind. */
export const FOLLOW_KEEP_UP = 1.25;
/** Farther than this many times its distance from its place (and at least `FOLLOW_HOP_MIN`), it hops there. */
export const FOLLOW_HOP_GAPS = 6;
export const FOLLOW_HOP_MIN = 600;
/** Its leader is standing still when slower than this. */
const STILL = 20;

/**
 * How the game is seen, which decides where "behind" is:
 * - `side`: side-on with a floor (platformer, auto-runner): behind along x, on the leader's floor.
 * - `air`: side-on in the air (flying): behind along x, at the leader's height.
 * - `walk`: walk-around (top-down, tap-to-move): behind along the way the leader last walked.
 */
export type FollowView = 'side' | 'air' | 'walk';

interface Point {
  x: number;
  y: number;
}
interface Box extends Point {
  width: number;
  height: number;
}
interface Moving extends Box {
  vx: number;
  vy: number;
}

/** The way a leader starts out facing: right in side-on games, into the screen (up) walking around. */
export function startHeading(view: FollowView): Point {
  return view === 'walk' ? { x: 0, y: -1 } : { x: 1, y: 0 };
}

/** The way the leader faces now: the way it is moving, else the way it last moved. */
export function headingOf(leader: Moving, view: FollowView, last: Point): Point {
  if (view !== 'walk') {
    return Math.abs(leader.vx) > STILL ? { x: Math.sign(leader.vx), y: 0 } : last;
  }
  const speed = Math.hypot(leader.vx, leader.vy);
  return speed > STILL ? { x: leader.vx / speed, y: leader.vy / speed } : last;
}

/**
 * Where the follower wants to be (its center): `distance` behind its leader. In `side` games it
 * stands on `floor` (the bottom of the player's feet when it last stood on the ground), so it
 * doesn't jump along. Kept inside the scene.
 */
export function followSpot(
  behavior: Follow,
  follower: Box,
  leader: Box,
  heading: Point,
  view: FollowView,
  scene: { width: number; height: number },
  floor?: number,
): Point {
  const distance = behavior.distance ?? FOLLOW_DEFAULT_DISTANCE;
  const x = leader.x - heading.x * distance;
  const y =
    view === 'walk'
      ? leader.y - heading.y * distance
      : view === 'side'
        ? (floor ?? leader.y + leader.height / 2) - follower.height / 2
        : leader.y;
  const clamp = (v: number, size: number, edge: number) =>
    Math.min(Math.max(v, size / 2), Math.max(size / 2, edge - size / 2));
  return { x: clamp(x, follower.width, scene.width), y: clamp(y, follower.height, scene.height) };
}

/**
 * The follower's move this step: a velocity toward `spot`, or a hop straight to it when it is
 * far behind. It stands still once in place, and while its leader stands still with it close by
 * (so it doesn't walk around a resting player to get behind it).
 */
export function followMove(
  behavior: Follow,
  follower: Point,
  spot: Point,
  leader: Moving,
): { vx: number; vy: number; hop?: Point } {
  const distance = behavior.distance ?? FOLLOW_DEFAULT_DISTANCE;
  const dx = spot.x - follower.x;
  const dy = spot.y - follower.y;
  const gap = Math.hypot(dx, dy);
  if (gap > Math.max(FOLLOW_HOP_MIN, distance * FOLLOW_HOP_GAPS)) {
    return { vx: 0, vy: 0, hop: { x: spot.x, y: spot.y } };
  }
  const leaderSpeed = Math.hypot(leader.vx, leader.vy);
  const near = Math.hypot(leader.x - follower.x, leader.y - follower.y) <= distance * 1.6;
  if (gap < FOLLOW_SETTLE || (leaderSpeed <= STILL && near)) return { vx: 0, vy: 0 };
  const top = Math.max(behavior.speed ?? FOLLOW_DEFAULT_SPEED, leaderSpeed * FOLLOW_KEEP_UP);
  const speed = Math.min(gap * FOLLOW_EASE, top);
  return { vx: (dx / gap) * speed, vy: (dy / gap) * speed };
}
