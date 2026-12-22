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

/** Things that lie flat on the ground, by the last word of their slot's name. */
const FLAT_WATER = new Set(
  'water pond lake river stream creek brook sea ocean puddle pool lagoon moat canal swamp mud lava'.split(
    ' ',
  ),
);
const FLAT_PATHS = new Set(
  'path pathway footpath road roadway street trail sidewalk walkway pavement'.split(' '),
);
/** Words after the thing's name that say which piece of it this is ("river-bend", "path-2"). */
const PIECE_WORDS = new Set(
  'tile patch piece segment section strip surface bend corner curve straight end start middle center left right top bottom horizontal vertical small medium large big long short wide'.split(
    ' ',
  ),
);

/** How thick water and paths are drawn (world pixels): a path crossing water lies over it. */
export const PATCH_HEIGHT = { water: 2, path: 3 } as const;

/**
 * Water and paths are flat by nature: in a walk-around game the view draws them this thick
 * (world pixels), a low patch on the ground, rather than as tall as they are long (a pond was a
 * tall blue box that walled off the view: benchmark/LOOKS-DROP.md). One with a model keeps the
 * model's own low shape (`flatModelHeight`). Undefined for everything else, a "water-tower" or a
 * "river-rock" too: the last word is the thing itself (before any "of": a "puddle-of-mud" is a
 * puddle, a "bottle-of-water" isn't water). Drawing only: a
 * `solid` pond still stops the hero at its edge (it collides by `standingHeight`).
 */
export function flatPatch(slot: string, kind: string | undefined): number | undefined {
  if (kind !== 'terrain' && kind !== 'hazard') return undefined;
  const all = slot.toLowerCase().split(/[^a-z]+/);
  const of = all.indexOf('of');
  const words = (of > 0 ? all.slice(0, of) : all).filter(
    (w) => w.length > 1 && !PIECE_WORDS.has(w),
  );
  const thing = words.at(-1)?.replace(/s$/, '');
  if (thing === undefined) return undefined;
  if (FLAT_WATER.has(thing)) return PATCH_HEIGHT.water;
  return FLAT_PATHS.has(thing) ? PATCH_HEIGHT.path : undefined;
}

/**
 * How tall a model of water or a path (a made "mud puddle") is drawn over its footprint, world
 * pixels: its own proportions, so a puddle stays low instead of standing as tall as a wall. Never
 * thinner than the plain patch, nor taller than the footprint's shorter side.
 */
export function flatModelHeight(
  model: { x: number; y: number; z: number },
  width: number,
  height: number,
  patch: number,
): number {
  const scale = Math.min(width / Math.max(model.x, 1e-6), height / Math.max(model.z, 1e-6));
  return Math.min(Math.max(model.y * scale, patch), Math.min(width, height));
}
