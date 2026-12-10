/**
 * Backdrops for built games (see `packages/sdk/src/three/backdrops.ts`): a 3D side-view game
 * (jumping, running, flying) gets scenery behind its level picked from the kid's place, in
 * plain code: the plan's setting and the game's background and scene names first, then its
 * title, goal and hero. The backdrop's models are copied into the launch.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  BACKDROP_PIECES,
  type BackdropScenery,
  type GameBackdrop,
  type GameManifest,
  type GameSpec,
} from '@sparkplay/spec';
import { MODEL_PACKS_DIR, wordsOf } from './models.js';
import { walksAround } from './themes.js';

/** Words for each backdrop, most specific first: the first backdrop whose word appears wins. */
const BACKDROP_WORDS: [GameBackdrop, string[]][] = [
  ['space', ['space', 'galaxy', 'planet', 'asteroid', 'cosmic', 'moon', 'mar', 'orbit', 'meteor']],
  ['castle', ['castle', 'kingdom', 'palace', 'fortress', 'tower', 'dungeon']],
  ['jungle', ['jungle', 'rainforest', 'tropical', 'safari']],
  [
    'snow',
    ['snow', 'snowy', 'ice', 'icy', 'winter', 'frozen', 'arctic', 'igloo', 'glacier', 'penguin'],
  ],
  ['beach', ['beach', 'island', 'shore', 'sea', 'ocean', 'coast', 'pirate', 'seaside']],
  ['forest', ['forest', 'wood', 'woods', 'tree', 'treetop', 'grove']],
  [
    'meadow',
    ['meadow', 'field', 'farm', 'garden', 'hill', 'grass', 'park', 'countryside', 'valley'],
  ],
  ['sky', ['sky', 'cloud', 'rainbow', 'heaven', 'air']],
];

/** The backdrop for a 3D side-view game (or none for walk-around games); `sky` when unsure. */
export function pickBackdrop(
  manifest: GameManifest,
  spec: GameSpec | undefined,
): GameBackdrop | undefined {
  if (walksAround(manifest)) return undefined;
  return placeOf(manifest, spec) ?? 'sky';
}

/**
 * Where the game happens, as one of the backdrop places, from the plan's setting and the
 * game's scene and background names first, then its title, goal and hero; undefined if unsure.
 * For any game (walk-around games use it to pick ground that fits).
 */
export function placeOf(manifest: GameManifest, spec?: GameSpec): GameBackdrop | undefined {
  const words = (texts: (string | undefined)[]) =>
    new Set(texts.flatMap((t) => (t ? wordsOf(t) : [])));
  const place = words([
    spec?.flavor.setting?.value,
    ...manifest.scenes.flatMap((s) => [s.id, ...(s.background ?? []).map((b) => b.slot)]),
  ]);
  const story = words([
    spec?.flavor.title?.value,
    manifest.title,
    spec?.core?.goal?.value,
    spec?.core?.hero?.role?.value,
  ]);
  for (const found of [place, story])
    for (const [id, list] of BACKDROP_WORDS) if (list.some((w) => found.has(w))) return id;
  return undefined;
}

/**
 * Copies a backdrop's models (and their packs' shared texture and license) into a launch as
 * `public/models/<pack>/...`, where the SDK loads them: the place's own models
 * (`display.scenery`) when it has them. Missing files are skipped.
 */
export function attachBackdrop(
  id: GameBackdrop,
  gameDir: string,
  dir: string = MODEL_PACKS_DIR,
  scenery?: readonly BackdropScenery[],
): void {
  const copy = (from: string, to: string) => {
    if (!existsSync(from)) return;
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  };
  const packs = new Set<string>();
  const refs = scenery?.length ? scenery.map((s) => s.model) : BACKDROP_PIECES[id];
  for (const ref of refs) {
    const [pack, model] = ref.split('/') as [string, string];
    packs.add(pack);
    copy(
      join(dir, pack, 'models', `${model}.glb`),
      join(gameDir, 'public', 'models', pack, `${model}.glb`),
    );
  }
  for (const pack of packs) {
    const catalog = join(dir, pack, 'catalog.json');
    if (!existsSync(catalog)) continue;
    const shared =
      (JSON.parse(readFileSync(catalog, 'utf8')) as { shared?: string[] }).shared ?? [];
    for (const file of shared)
      copy(
        join(dir, pack, file),
        join(gameDir, 'public', 'models', pack, file.replace(/^models\//, '')),
      );
  }
}
