/**
 * Side-view framing in 3D. A side-on level on a phone is tall (the whole scene height shows),
 * but most levels keep their platforms and items in the lower part, so the top of the screen
 * was empty sky. The 3D view moves in just far enough to keep the highest platform or item in
 * view (never closer than MIN_SCALE), and follows the hero up and down inside the game's view.
 *
 * Drawing only: the world's camera, collisions and rules don't change. Pointers are mapped back
 * through the same framing (`framedPointer`), so a finger still points where it touches.
 */
import type { GameManifest } from '@sparkplay/spec';

/** Never show less than this share of the view's height (things stay big enough to read). */
export const MIN_SCALE = 0.6;
/** Room kept above the highest platform or item (world pixels): enough to jump up to it. */
export const HEADROOM = 200;

/** Behaviors that make things appear during play (possibly from above the view). */
const SPAWNS = new Set(['spawner', 'waves']);

/**
 * Whether a side-on game may be framed closer: jumping and running games only (not flying,
 * which uses the whole height), and none where things appear during play.
 */
export function canFrame(manifest: GameManifest): boolean {
  const player = manifest.entities[manifest.player];
  const movement = player?.behaviors.find((b) =>
    ['platformer', 'auto-runner', 'flying', 'top-down', 'tap-to-move'].includes(b.type),
  )?.type;
  if (movement !== 'platformer' && movement !== 'auto-runner') return false;
  return !Object.values(manifest.entities).some((e) => e.behaviors.some((b) => SPAWNS.has(b.type)));
}

/** The top of the highest thing drawn in the scene besides the hero (world pixels), or null. */
export function contentTop(
  manifest: GameManifest,
  entities: readonly { entity: string; y: number; height: number }[],
): number | null {
  let top: number | null = null;
  for (const e of entities) {
    if (e.entity === manifest.player) continue;
    if (manifest.entities[e.entity]?.asset === undefined) continue; // Invisible (a spawner).
    const y = e.y - e.height / 2;
    if (top === null || y < top) top = y;
  }
  return top;
}

/**
 * How much of the view's height to show (MIN_SCALE..1): enough to see from HEADROOM above the
 * highest thing down to the bottom of the view (the scene's bottom plus the ground band).
 */
export function frameScale(options: {
  viewHeight: number;
  sceneHeight: number;
  band: number;
  top: number | null;
}): number {
  if (options.top === null) return 1;
  // Shown: from HEADROOM above the top down to the scene's bottom, plus the ground band at its
  // usual height on screen (band * scale), so the buttons still sit on ground.
  const above = options.sceneHeight - Math.max(0, options.top - HEADROOM);
  return Math.min(1, Math.max(MIN_SCALE, above / (options.viewHeight - options.band)));
}

export interface Framing {
  /** Share of the view's size shown (1 = the whole view, as in 2D). */
  scale: number;
  /** The middle of what is shown (world pixels). */
  centerX: number;
  centerY: number;
}

/**
 * Where to look: the world camera's view (top-left `camera`, size `view`) shrunk to `scale`,
 * following the hero inside the world's view. The ground band keeps its usual height on screen.
 */
export function frame(
  camera: { x: number; y: number },
  view: { width: number; height: number },
  scale: number,
  hero: { x: number; y: number } | null,
  scene: { height: number; band: number },
): Framing {
  const halfW = (view.width * scale) / 2;
  const halfH = (view.height * scale) / 2;
  const clamp = (v: number, lo: number, hi: number) =>
    lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));
  const centerX = hero
    ? clamp(hero.x, camera.x + halfW, camera.x + view.width - halfW)
    : camera.x + view.width / 2;
  const bottom = Math.min(camera.y + view.height, scene.height + scene.band * scale);
  const centerY = clamp(hero ? hero.y : bottom, camera.y + halfH, bottom - halfH);
  return { scale, centerX, centerY };
}

/**
 * A pointer on the screen (screen pixels of the full view) as the screen point the world
 * expects: the world adds its camera to it, so this lands where the finger is in the framed
 * picture.
 */
export function framedPointer(
  p: { x: number; y: number },
  framing: Framing,
  camera: { x: number; y: number },
  view: { width: number; height: number },
): { x: number; y: number } {
  return {
    x: framing.centerX - camera.x + (p.x - view.width / 2) * framing.scale,
    y: framing.centerY - camera.y + (p.y - view.height / 2) * framing.scale,
  };
}
