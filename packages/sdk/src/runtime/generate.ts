/**
 * Simple level generation: platform towers and obstacle courses that are always reachable,
 * because gaps come from the player's own jump. Pure (takes the seeded RNG), so a seed always
 * gives the same level and every generator is unit-tested.
 */
import type { Behavior, Entity, Generate, GameManifest } from '@sparkplay/spec';
import { AUTO_RUNNER_DEFAULTS, PLATFORMER_DEFAULTS } from './movement.js';
import type { Rng } from './rng.js';
import { DEFAULT_ENTITY_SIZE } from './world.js';

export interface Placement {
  entity: string;
  x: number;
  y: number;
}

/** How the player jumps: peak height, time in the air, and running speed. */
export interface JumpProfile {
  height: number;
  airtime: number;
  speed: number;
}

/** Seconds of running before the first generated obstacle. */
export const OBSTACLE_START_SECONDS = 2.5;

/** Keep generated things below the HUD. */
export const GENERATE_TOP_MARGIN = 200;

/** The player's jump, from its platformer or auto-runner settings (defaults if unset). */
export function jumpProfile(manifest: GameManifest): JumpProfile {
  const behaviors: readonly Behavior[] = manifest.entities[manifest.player]?.behaviors ?? [];
  const move = behaviors.find((b) => b.type === 'platformer' || b.type === 'auto-runner');
  const defaults = move?.type === 'auto-runner' ? AUTO_RUNNER_DEFAULTS : PLATFORMER_DEFAULTS;
  const jump =
    (move && 'jumpStrength' in move ? move.jumpStrength : undefined) ?? defaults.jumpStrength;
  const gravity = (move && 'gravity' in move ? move.gravity : undefined) ?? defaults.gravity;
  const speed = (move && 'speed' in move ? move.speed : undefined) ?? defaults.speed;
  return { height: (jump * jump) / (2 * gravity), airtime: (2 * jump) / gravity, speed };
}

function sizeOf(entity: Entity | undefined): { width: number; height: number } {
  return entity?.size ?? DEFAULT_ENTITY_SIZE;
}

/**
 * Runs one generator for a scene of `scene` size. `start` is where the player begins.
 * Places as many items as fit (up to `count`).
 */
export function generate(
  gen: Generate,
  manifest: GameManifest,
  scene: { width: number; height: number },
  start: { x: number; y: number },
  rng: Rng,
): Placement[] {
  const jump = jumpProfile(manifest);
  const out: Placement[] = [];
  const above = (id: string, top: number, x: number) => {
    out.push({ entity: id, x, y: top - sizeOf(manifest.entities[id]).height / 2 - 8 });
  };

  if (gen.type === 'platforms') {
    const pw = sizeOf(manifest.entities[gen.platform]);
    // Step up at most 70% of the jump height; never sideways further than half the reach.
    const rise = Math.max(24, Math.min(jump.height * 0.7, jump.height - 16));
    const reach = Math.max(pw.width, jump.speed * jump.airtime * 0.5);
    const minX = pw.width / 2 + 8;
    const maxX = scene.width - pw.width / 2 - 8;
    let x = Math.min(maxX, Math.max(minX, start.x));
    let top = scene.height - rise; // The bottom edge is ground.
    let lastTop: number | undefined;
    let lastX = x;
    for (let i = 0; i < gen.count && top > GENERATE_TOP_MARGIN; i++) {
      const shift = rng.range(-1, 1) * Math.min(reach, (maxX - minX) / 2);
      x = Math.min(maxX, Math.max(minX, x + shift));
      out.push({ entity: gen.platform, x, y: top + pw.height / 2 });
      if (gen.collectible) above(gen.collectible, top, x);
      lastTop = top;
      lastX = x;
      top -= rise;
    }
    if (gen.goal && lastTop !== undefined) above(gen.goal, lastTop, lastX);
    return out;
  }

  const ow = sizeOf(manifest.entities[gen.obstacle]);
  const distance = jump.speed * jump.airtime; // How far one jump carries the player.
  // Give the player a few seconds of running (and time to read the intro) before the first one.
  let x = start.x + Math.max(600, jump.speed * OBSTACLE_START_SECONDS, distance);
  const end = scene.width - 300;
  for (let i = 0; i < gen.count && x < end; i++) {
    out.push({ entity: gen.obstacle, x, y: scene.height - ow.height / 2 });
    const gap = rng.range(1.4, 2.2) * distance + ow.width;
    if (gen.collectible && x + gap < end) {
      out.push({ entity: gen.collectible, x: x + gap / 2, y: scene.height - jump.height * 0.75 });
    }
    x += gap;
  }
  if (gen.goal) {
    const goal = sizeOf(manifest.entities[gen.goal]);
    out.push({ entity: gen.goal, x: scene.width - 150, y: scene.height - goal.height / 2 });
  }
  return out;
}
