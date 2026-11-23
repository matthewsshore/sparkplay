/**
 * Sounds and music for built games. A launch gets real audio from the sound library in
 * `assets/sounds` (`catalog.json`): each `sfx` slot is matched by what plays it (a collectible's
 * sound is a pickup, a hazard's a hurt, a blaster's a shot...) and the words in its name
 * (`coin-ding`, `dog-bark`, `jump`); each `music` slot gets the loop whose mood fits the game
 * (`spooky` for a haunted house, `space` for rockets). Plain code, no model calls: the same
 * manifest always gets the same sounds. Sneak peeks keep their placeholder beeps.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { wordsOf } from './models.js';

export const SOUNDS_DIR = join(repoRoot, 'assets', 'sounds');

/** What a sound is for, from what plays it. */
export type SoundRole =
  'collect' | 'power-up' | 'hurt' | 'defeat' | 'shoot' | 'jump' | 'win' | 'lose' | 'other';

export interface SoundCatalog {
  sounds: { id: string; pack: string; roles: SoundRole[]; words: string[] }[];
  music: { id: string; mood: string; words: string[] }[];
}

/** A picked file, relative to the library: `sfx/<id>.m4a` or `music/<id>.m4a`. */
export type SoundRef = `${'sfx' | 'music'}/${string}.m4a`;

/** The sound used when nothing about a slot says what it is. */
const FALLBACK_SFX = 'pop';
/** The music for a game whose words don't suggest a mood. */
const FALLBACK_MUSIC = 'happy';
/** The loop each mood suggests. */
const MOOD_MUSIC: Record<string, string> = {
  bright: 'happy',
  silly: 'happy',
  cozy: 'calm',
  calm: 'calm',
  adventure: 'adventure',
  spooky: 'spooky',
  space: 'space',
};

const ROLE_BY_BEHAVIOR: Record<string, SoundRole> = {
  collectible: 'collect',
  hazard: 'hurt',
  'power-up': 'power-up',
  defeatable: 'defeat',
  blaster: 'shoot',
};

export function loadSoundCatalog(dir: string = SOUNDS_DIR): SoundCatalog {
  return JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8')) as SoundCatalog;
}

/**
 * Picks a file for each `sfx` and `music` slot: slot id -> `sfx/<id>.m4a` | `music/<id>.m4a`.
 * Different slots get different sounds when another one fits as well, so a game's sounds can
 * be told apart.
 */
export function pickSounds(
  manifest: GameManifest,
  catalog: SoundCatalog,
): Record<string, SoundRef> {
  const picks: Record<string, SoundRef> = {};
  const used = new Set<string>();
  for (const [slot, def] of Object.entries(manifest.assets)) {
    if (def.kind !== 'sfx') continue;
    const roles = new Set<SoundRole>();
    const owners: string[] = [];
    for (const [id, entity] of Object.entries(manifest.entities)) {
      for (const b of entity.behaviors) {
        if ('sfx' in b && b.sfx === slot && ROLE_BY_BEHAVIOR[b.type]) {
          roles.add(ROLE_BY_BEHAVIOR[b.type]!);
          owners.push(id);
        }
      }
    }
    const words = new Set(wordsOf(slot));
    const head = wordsOf(slot).at(-1);
    const ownerWords = new Set(owners.flatMap(wordsOf));
    let best: string | undefined;
    let bestScore = 0;
    for (const sound of catalog.sounds) {
      const named =
        sound.words.filter((w) => words.has(w)).length * 2 +
        (head && sound.words.includes(head) ? 2 : 0);
      const owned = sound.words.filter((w) => ownerWords.has(w)).length;
      const role = sound.roles.some((r) => roles.has(r)) ? 3 : 0;
      // A slot played by a behavior only gets sounds made for that job.
      if (roles.size > 0 && role === 0) continue;
      const score = named + owned + role - (used.has(sound.id) ? 0.5 : 0);
      if (named + owned + role > 0 && score > bestScore) {
        best = sound.id;
        bestScore = score;
      }
    }
    const id = best ?? FALLBACK_SFX;
    picks[slot] = `sfx/${id}.m4a`;
    used.add(id);
  }

  // The title counts twice: it says what the game is about.
  const gameWords = [
    manifest.title,
    manifest.title,
    ...Object.keys(manifest.assets),
    ...Object.keys(manifest.entities),
    ...manifest.scenes.map((s) => s.id),
  ].flatMap(wordsOf);
  for (const [slot, def] of Object.entries(manifest.assets)) {
    if (def.kind !== 'music') continue;
    // The music slot's own name counts most ("spooky-tune"), then the whole game's words.
    const own = new Set(wordsOf(slot));
    // The game's mood (display.mood) points at a loop too, below the slot's own name.
    const moodTrack = manifest.display?.mood ? MOOD_MUSIC[manifest.display.mood] : undefined;
    let best = FALLBACK_MUSIC;
    let bestScore = 0;
    for (const track of catalog.music) {
      const score =
        track.words.filter((w) => own.has(w)).length * 10 +
        (track.id === moodTrack ? 5 : 0) +
        gameWords.filter((w) => track.words.includes(w)).length;
      if (score > bestScore) {
        best = track.id;
        bestScore = score;
      }
    }
    picks[slot] = `music/${best}.m4a`;
  }
  return picks;
}

/**
 * Copies the picked sounds (and the licenses of the packs they come from) into the game folder
 * as `public/sounds/...` and returns the asset pack entries (slot id -> relative URL).
 */
export function attachSounds(
  manifest: GameManifest,
  gameDir: string,
  dir: string = SOUNDS_DIR,
): Record<string, string> {
  if (!existsSync(join(dir, 'catalog.json'))) return {};
  const catalog = loadSoundCatalog(dir);
  const picks = pickSounds(manifest, catalog);
  if (Object.keys(picks).length === 0) return {};
  const out = join(gameDir, 'public', 'sounds');
  const licenses = new Set<string>();
  const assetPack: Record<string, string> = {};
  for (const [slot, ref] of Object.entries(picks)) {
    const [folder, file] = ref.split('/') as [string, string];
    mkdirSync(join(out, folder), { recursive: true });
    copyFileSync(join(dir, ref), join(out, folder, file));
    assetPack[slot] = `sounds/${ref}`;
    const id = file.replace(/\.m4a$/, '');
    licenses.add(
      folder === 'music'
        ? 'sparkplay-music'
        : (catalog.sounds.find((s) => s.id === id)?.pack ?? ''),
    );
  }
  mkdirSync(join(out, 'licenses'), { recursive: true });
  for (const license of licenses) {
    if (license)
      copyFileSync(
        join(dir, 'licenses', `${license}.txt`),
        join(out, 'licenses', `${license}.txt`),
      );
  }
  return assetPack;
}
