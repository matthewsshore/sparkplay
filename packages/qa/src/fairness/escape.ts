/**
 * The escape check (fairness): after a danger hurts the hero, a kid who runs away should get
 * away. A bot walks the hero into the nearest danger, then runs from the dangers for a few
 * seconds; losing more lives while running means the dangers are unfair (too fast, too many
 * too close, or nowhere to go). Runs headless on the manifest, for walk-around games with
 * lives (top-down movement); the SDK's hurt rule (a push away and a moment of safety) is the
 * same in every game, so what this catches is the level itself.
 */
import {
  HIT_INVULNERABLE_SECONDS,
  loadGroundPhysics,
  needsGroundPhysics,
  World,
  type EntityState,
  type ScriptFn,
} from '@sparkplay/sdk/headless';
import type { GameManifest } from '@sparkplay/spec';
import type { QaFailure } from '../report.js';

/** How long the bot runs away after the first hit: the safe time, then 2 s more. */
export const ESCAPE_SECONDS = HIT_INVULNERABLE_SECONDS + 2;
/** How long the bot looks for a danger to walk into (game seconds). */
const APPROACH_SECONDS = 20;
const STEPS_PER_SECOND = 60;

export interface EscapeRun {
  /** Whether the bot reached a danger and was hurt. */
  hit: boolean;
  /** Lives lost while running away after the first hit. */
  lostRunning: number;
}

/** Arrow keys toward (dx, dy), ignoring tiny differences. */
function arrows(dx: number, dy: number): string[] {
  const keys: string[] = [];
  if (dx > 8) keys.push('right');
  if (dx < -8) keys.push('left');
  if (dy > 8) keys.push('down');
  if (dy < -8) keys.push('up');
  return keys;
}

/** Plays the escape run on a manifest's first scene (scripts do nothing here). */
export async function escapeRun(manifest: GameManifest, seed = 1): Promise<EscapeRun> {
  if (needsGroundPhysics(manifest)) await loadGroundPhysics();
  const scripts: Record<string, ScriptFn> = Object.fromEntries(
    manifest.hooks.map((h) => [h.script, () => {}]),
  );
  const world = new World(manifest, { seed, scripts });
  const dangers = new Set(
    Object.entries(manifest.entities)
      .filter(([, e]) =>
        e.behaviors.some((b) => b.type === 'hazard' && (b.effect ?? 'lose-life') === 'lose-life'),
      )
      .map(([id]) => id),
  );
  const nearest = (hero: EntityState) =>
    world
      .getState()
      .entities.filter((e) => dangers.has(e.entity))
      .sort(
        (a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y),
      )[0];
  const lives = () => world.getState().lives ?? 0;
  try {
    const start = lives();
    for (let i = 0; i < APPROACH_SECONDS * STEPS_PER_SECOND; i++) {
      const hero = world.player;
      if (!hero || world.getState().status !== 'playing') return { hit: false, lostRunning: 0 };
      // Dangers may come later (waves, spawners): wait for one.
      const danger = nearest(hero);
      world.setInput(danger ? arrows(danger.x - hero.x, danger.y - hero.y) : []);
      world.step();
      if (lives() < start) break;
    }
    const afterHit = lives();
    if (afterHit >= start) return { hit: false, lostRunning: 0 };
    for (let i = 0; i < ESCAPE_SECONDS * STEPS_PER_SECOND; i++) {
      const hero = world.player;
      if (!hero || world.getState().status !== 'playing') break;
      const danger = nearest(hero);
      world.setInput(danger ? arrows(hero.x - danger.x, hero.y - danger.y) : []);
      world.step();
    }
    return { hit: true, lostRunning: afterHit - lives() };
  } finally {
    world.dispose();
  }
}

/** The escape check's findings for a game (none for games it doesn't apply to). */
export async function escapeCheck(manifest: GameManifest): Promise<QaFailure[]> {
  const movement = manifest.entities[manifest.player]?.behaviors.some((b) => b.type === 'top-down');
  if (!movement || manifest.rules.lives === undefined) return [];
  let run: EscapeRun;
  try {
    run = await escapeRun(manifest);
  } catch {
    return []; // A game that can't run headless is reported by the other layers.
  }
  if (!run.hit || run.lostRunning === 0) return [];
  return [
    {
      layer: 'fairness',
      severity: run.lostRunning >= 2 ? 'major' : 'minor',
      message: `After a danger hurt the hero, running away didn't help: it lost ${run.lostRunning} more ${run.lostRunning === 1 ? 'life' : 'lives'} in ${ESCAPE_SECONDS} s. Give the hero room to get away: fewer dangers close together, slower chasers, more space around them.`,
      suspectedArea: 'src/manifest.json (scenes, dangers)',
    },
  ];
}
