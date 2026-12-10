/**
 * The looks check for launches. QA's vision judge scores how good a game looks (0-10: place,
 * characters, scenery, arrangement, polish) in the same call that checks the screens work,
 * and plain code counts what the platform gave the game (models, scenery, a world theme). A
 * launch that works but looks bare gets one extra attempt (beyond the fix attempts): the set
 * dresser re-dresses it in plain code from the notes when it can (3D walk-around and side-view
 * games, `tuneFromNotes`), otherwise the coder gets the notes. If that attempt breaks anything
 * or looks worse, the build keeps the working version. Looks never fail a game.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LooksVerdict } from '@sparkplay/qa';
import type { GameManifest } from '@sparkplay/spec';
import { walksAround } from './themes.js';

/** Below this score (out of 10), a working launch gets one attempt to look better. */
export const LOOKS_BAR = 7;

export interface LooksFacts {
  /** Hero, enemy, collectible and hazard slots, and how many got a 3D model. */
  characters: { total: number; withModel: number };
  /** Terrain slots that got a model (scenery the coder placed). */
  scenery: number;
  theme: string | null;
  view: '2d' | '3d';
}

/** What the platform gave a written game (from its manifest and asset pack). */
export function looksFacts(manifest: GameManifest, gameDir: string): LooksFacts {
  const packFile = join(gameDir, 'src', 'asset-pack.json');
  const pack = existsSync(packFile)
    ? (JSON.parse(readFileSync(packFile, 'utf8')) as Record<string, string>)
    : {};
  const hasModel = (slot: string) => typeof pack[slot] === 'string' && pack[slot].endsWith('.glb');
  const slots = Object.entries(manifest.assets);
  const characters = slots.filter(([, a]) =>
    ['hero', 'enemy', 'collectible', 'hazard'].includes(a.kind),
  );
  return {
    characters: {
      total: characters.length,
      withModel: characters.filter(([id]) => hasModel(id)).length,
    },
    scenery: slots.filter(([id, a]) => a.kind === 'terrain' && hasModel(id)).length,
    theme: manifest.display?.theme ?? null,
    view: manifest.display?.view ?? '2d',
  };
}

/** Notes from the plain-code facts the coder can act on. */
export function factNotes(manifest: GameManifest, facts: LooksFacts): string[] {
  const notes: string[] = [];
  if (facts.view === '3d' && walksAround(manifest) && facts.scenery === 0)
    notes.push(
      'There is no scenery: add a few decorations (terrain slots used by entities with no behaviors), named for what they are so they get models (crates, rocks, trees, consoles, barrels).',
    );
  return notes;
}

/** True when a working launch should get one more attempt to look better. */
export function wantsLooksRetry(looks: LooksVerdict | undefined): looks is LooksVerdict {
  return looks !== undefined && looks.score < LOOKS_BAR;
}

/** The request for the looks attempt: keep everything that works, improve the look. */
export function looksFixRequestText(looks: LooksVerdict, extra: readonly string[] = []): string {
  const notes = [...looks.notes, ...extra].map((n) => `- ${n}`).join('\n');
  return `The game passed QA: it works. But it looks bare to a kid (looks ${looks.score}/10). Make it look better without breaking anything: keep every rule, entity, behavior, win and lose condition, number and script exactly as they are, and only add things for the look or move collectibles (natural placement, better slot names). Add scenery as decoration: a terrain slot whose entities have no behaviors at all ("behaviors": []), so it is drawn but nothing bumps into it and it can never block or trap anyone; don't add solid scenery in this step. Don't remove anything the kid asked for. Put decorations along the side and far (top) edges and in the far corners, not on top of things to collect or the hero's start. In 3D walk-around games the camera looks from behind the hero (from the bottom of the screen), so keep the bottom edge and the lower corners clear, and keep each decoration no bigger than about twice the hero, so nothing ever hides the hero. Answer again with the complete files, in the same format.

<looks_notes>
${notes || '- Add a little scenery and place items more naturally.'}
</looks_notes>`;
}
