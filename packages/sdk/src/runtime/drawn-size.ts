/**
 * What you see is what collides (2026-12-03). In 3D games a model fitted into its box fills only
 * part of it (creatures are round, people are thin), so characters used to be drawn bigger than
 * their box. Then the hero's head went into a box it bumped from below, and things looked touched
 * before they were. Now a 3D game's characters are simply bigger: the box itself grows by these
 * factors (feet stay where they were), and the view draws every model exactly its box.
 * Terrain (ground, platforms, walls) keeps its size, so levels line up as designed.
 */
import type { GameManifest } from '@sparkplay/spec';

export const SIZE_IN_3D: Readonly<Record<string, number>> = {
  hero: 1.5,
  enemy: 1.5,
  collectible: 1.35,
  hazard: 1.25,
};

const WALK_AROUND = new Set(['top-down', 'tap-to-move']);

/** How much bigger an entity's box is in this game (1 in 2D games and for terrain). */
export function sizeFactor(manifest: GameManifest, entity: string): number {
  if (manifest.display?.view !== '3d') return 1;
  const asset = manifest.entities[entity]?.asset;
  const kind = asset === undefined ? undefined : manifest.assets[asset]?.kind;
  return (kind && SIZE_IN_3D[kind]) ?? 1;
}

/** A walk-around game (its entities stand on a floor, not side-on with feet at the bottom). */
export function walksAroundGame(manifest: GameManifest): boolean {
  const player = manifest.entities[manifest.player];
  return player?.behaviors.some((b) => WALK_AROUND.has(b.type)) ?? false;
}

/**
 * An entity's box in this game, from its size and where it was placed: bigger by its factor,
 * and side-on with its feet (the box's bottom) where they were placed.
 */
export function boxIn(
  manifest: GameManifest,
  entity: string,
  at: { x: number; y: number },
  size: { width: number; height: number },
): { x: number; y: number; width: number; height: number } {
  const f = sizeFactor(manifest, entity);
  if (f === 1) return { ...at, ...size };
  const width = size.width * f;
  const height = size.height * f;
  const y = walksAroundGame(manifest) ? at.y : at.y - (height - size.height) / 2;
  return { x: at.x, y, width, height };
}

/**
 * How tall a thing stands on a walk-around game's floor, world pixels: its box is its footprint
 * and this is its height. Ground and walls (`terrain`) stand twice their longest side (they read
 * as blocks and walls, not tiles); everything else is as tall as its box's shorter side. The
 * view draws it this tall and a `solid` one collides this tall (the hero can stand on its top).
 */
export function standingHeight(kind: string | undefined, width: number, height: number): number {
  return kind === 'terrain' ? Math.max(width, height) * 2 : Math.min(width, height);
}
