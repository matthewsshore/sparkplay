/**
 * World themes for built games (see `packages/sdk/src/three/themes.ts`): when a 3D walk-around
 * game happens somewhere we have a hand-made theme for, the platform sets `display.theme` and
 * copies the theme's pieces into the launch. Picked in plain code from the kid's words (the
 * plan's setting, title, goal and hero, and the game's floor and scene names), so the same game
 * always gets the same world.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MOVEMENT_BEHAVIORS, type GameManifest, type GameSpec } from '@sparkplay/spec';
import { MODEL_PACKS_DIR, wordsOf } from './models.js';

type ThemeId = NonNullable<NonNullable<GameManifest['display']>['theme']>;

/** Each theme's model pack (must match the SDK's THEMES). */
export const THEME_PACKS: Record<ThemeId, string> = {
  'space-station': 'kenney-space-station',
};

/** Packs whose models fit each theme best: on a tie, a themed game picks from these first. */
export const THEME_FRIENDS: Record<ThemeId, string[]> = {
  'space-station': ['kenney-space-station', 'kenney-space'],
};

/**
 * Words that put a game in each theme. `strong` words name the place; `weak` words are about
 * the theme's world (an astronaut, aliens) and count when nothing else names a place.
 */
const THEME_WORDS: Record<ThemeId, { strong: string[]; weak: string[] }> = {
  'space-station': {
    strong: [
      'station',
      'spaceship',
      'starship',
      'mothership',
      'spacecraft',
      'moonbase',
      'lab',
      'laboratory',
      'scifi',
      'cockpit',
      'airlock',
    ],
    weak: ['space', 'astronaut', 'alien', 'galaxy', 'rocket', 'cosmic'],
  },
};

/** Places we have no theme for: a weak word alone doesn't move these games to a theme. */
const OTHER_PLACES = new Set([
  'forest',
  'garden',
  'jungle',
  'beach',
  'ocean',
  'sea',
  'castle',
  'kitchen',
  'house',
  'school',
  'farm',
  'desert',
  'park',
  'city',
  'meadow',
  'cave',
  'island',
  'snow',
  'planet',
  'moon',
  'mar',
]);

/** True for games whose hero walks around (top-down or tap-to-move): only those get themes. */
export function walksAround(manifest: GameManifest): boolean {
  const movement = manifest.entities[manifest.player]?.behaviors.find((b) =>
    (MOVEMENT_BEHAVIORS as readonly string[]).includes(b.type),
  )?.type;
  return movement === 'top-down' || movement === 'tap-to-move';
}

/** The theme for a 3D walk-around game, from the plan's and the game's words (or none). */
export function pickTheme(manifest: GameManifest, spec: GameSpec | undefined): ThemeId | undefined {
  if (!walksAround(manifest)) return undefined;
  const flavor = spec?.flavor;
  // The place itself counts most: the plan's setting, then floor and scene names.
  const place = [
    flavor?.setting?.value,
    ...manifest.scenes.flatMap((s) => [s.id, ...(s.background ?? []).map((b) => b.slot)]),
  ];
  const story = [
    flavor?.title?.value,
    manifest.title,
    spec?.core?.goal?.value,
    spec?.core?.hero?.role?.value,
  ];
  const words = (texts: (string | undefined)[]) =>
    new Set(texts.flatMap((t) => (t ? wordsOf(t.replace(/sci-fi/gi, 'scifi')) : [])));
  const placeWords = words(place);
  const allWords = words([...place, ...story]);
  for (const [id, { strong, weak }] of Object.entries(THEME_WORDS) as [
    ThemeId,
    (typeof THEME_WORDS)[ThemeId],
  ][]) {
    if (strong.some((w) => allWords.has(w))) return id;
    const elsewhere = [...placeWords].some((w) => OTHER_PLACES.has(w));
    if (!elsewhere && weak.some((w) => allWords.has(w))) return id;
  }
  return undefined;
}

/**
 * Copies a theme's pieces (its model pack's models, texture and license) into a launch as
 * `public/models/<pack>/...`, where the SDK loads them. Returns false when the pack is missing.
 */
export function attachTheme(
  theme: ThemeId,
  gameDir: string,
  dir: string = MODEL_PACKS_DIR,
): boolean {
  const pack = THEME_PACKS[theme];
  const from = join(dir, pack);
  if (!existsSync(join(from, 'models'))) return false;
  const to = join(gameDir, 'public', 'models', pack);
  const copyDir = (src: string, dest: string) => {
    mkdirSync(dest, { recursive: true });
    for (const entry of readdirSync(src, { withFileTypes: true })) {
      if (entry.isDirectory()) copyDir(join(src, entry.name), join(dest, entry.name));
      else copyFileSync(join(src, entry.name), join(dest, entry.name));
    }
  };
  copyDir(join(from, 'models'), to);
  if (existsSync(join(from, 'License.txt')))
    copyFileSync(join(from, 'License.txt'), join(to, 'License.txt'));
  return true;
}
