/**
 * Writes a coder result as a runnable game folder, from the blank reference game's template.
 * Generated games live in games/generated/<id> (git-ignored), at the same depth as reference
 * games, with a node_modules link to the SDK so they build without an install.
 */
import { copyFileSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import {
  attachModels,
  withLandscape,
  withMotions,
  withoutShapes,
  type MadeModel,
} from './models.js';
import { attachWorldLook, withLook, withWorldLook, type WorldArt } from './world-look.js';
import { attachLayout } from './world-layout.js';
import { LAND_FILE, LAND_SLOT } from './ground-layout.js';
import { attachBackdrop } from './backdrops.js';
import { attachTheme } from './themes.js';
import { attachSounds } from './sounds.js';
import { attachSprites } from './sprites.js';

const TEMPLATE = join(repoRoot, 'games', 'reference', 'blank');

export interface WrittenGame {
  dir: string;
  id: string;
}

/** Kebab-case id from a title, e.g. "Dragon Star Dash" -> "dragon-star-dash". */
export function gameId(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'game'
  );
}

export function writeGame(
  manifest: GameManifest,
  scripts: string | undefined,
  options: {
    id?: string;
    root?: string;
    assets?: Record<string, string>;
    /** A sneak peek: the game runs with the SDK's sneak-peek limits and sketch art. */
    sneakPeek?: boolean;
    /** Models made for this game from the kid's ideas (the hero, a friend or a danger). */
    made?: readonly MadeModel[];
    /** The world's look drawn from the kid's picture: its backdrop and ground pictures. */
    look?: WorldArt;
    /** The world's land model, for a game laid out on it (`withGround`). */
    land?: string;
  } = {},
): WrittenGame {
  const id = options.id ?? gameId(manifest.title);
  // 3D walk-around games are landscape.
  manifest = withLandscape(manifest);
  // A world's look (3D launches): its backdrop and ground, added to the hand-made kits.
  const look = manifest.display?.view === '3d' && !options.sneakPeek ? options.look : undefined;
  if (look) manifest = withLook(withWorldLook(manifest), look.look);
  const dir = join(options.root ?? join(repoRoot, 'games', 'generated'), id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'src'), { recursive: true });
  for (const file of ['index.html', 'vite.config.ts', 'tsconfig.json'])
    copyFileSync(join(TEMPLATE, file), join(dir, file));
  writeFileSync(
    join(dir, 'package.json'),
    `${JSON.stringify(
      {
        name: `@sparkplay/game-${id}`,
        version: '0.0.0',
        private: true,
        type: 'module',
        scripts: {
          build: 'vite build',
          'build:test': 'vite build --mode test --outDir dist-test',
          typecheck: 'tsc -p tsconfig.json --noEmit',
        },
        dependencies: { '@sparkplay/sdk': 'workspace:*' },
      },
      null,
      2,
    )}\n`,
  );
  // A game on a world's land has no placeholder shapes: every piece gets a model (a plain
  // stand-in for what it does when nothing matches), and decorations with none are left out.
  const onLand = Boolean(options.land && manifest.assets[LAND_SLOT] && !options.sneakPeek);
  // A 3D game's launch gets real models from the model pack (sneak peeks stay sketches).
  const plainGround = new Set<string>();
  // The things in the world's picture, standing around the play area, come with their models.
  const layoutPack =
    look?.look?.layout && manifest.display?.look?.layout ? attachLayout(look.look.layout, dir) : {};
  const own = {
    ...manifest,
    assets: Object.fromEntries(
      Object.entries(manifest.assets).filter(([slot]) => !slot.startsWith('scenery-')),
    ),
  };
  const models =
    manifest.display?.view === '3d' && !options.sneakPeek
      ? attachModels(own, dir, undefined, options.made, undefined, plainGround, {
          noShapes: onLand,
        })
      : {};
  // Made creatures without animations are moved in code by the SDK.
  manifest = withMotions(manifest, models, options.made);
  // A themed 3D launch gets its world's pieces (floor, walls, furniture).
  if (manifest.display?.view === '3d' && manifest.display.theme && !options.sneakPeek)
    attachTheme(manifest.display.theme, dir);
  // A 3D side-view launch gets its backdrop's models (trees, towers, palms...).
  if (manifest.display?.view === '3d' && manifest.display.backdrop && !options.sneakPeek)
    attachBackdrop(manifest.display.backdrop, dir);
  // A flat launch draws the kid's own pictures (cut out): the hero and the pieces they named.
  const spritePack = options.sneakPeek ? {} : attachSprites(manifest, dir, options.made);
  const lookPack = look ? attachWorldLook(manifest, dir, look, models, plainGround) : {};
  // The world's land model, when the game is laid out on it (`withGround`).
  const landPack: Record<string, string> = {};
  if (options.land && manifest.assets[LAND_SLOT] && !options.sneakPeek) {
    mkdirSync(join(dir, 'public', dirname(LAND_FILE)), { recursive: true });
    copyFileSync(options.land, join(dir, 'public', LAND_FILE));
    landPack[LAND_SLOT] = LAND_FILE;
  }
  if (onLand)
    manifest = withoutShapes(
      manifest,
      new Set(
        Object.keys({
          ...models,
          ...spritePack,
          ...lookPack,
          ...layoutPack,
          ...landPack,
          ...options.assets,
        }),
      ),
    );
  writeFileSync(join(dir, 'src', 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  // A launch (2D or 3D) gets real sounds and music from the sound library.
  const sounds = options.sneakPeek ? {} : attachSounds(manifest, dir);
  writeFileSync(
    join(dir, 'src', 'asset-pack.json'),
    `${JSON.stringify({ ...models, ...spritePack, ...lookPack, ...layoutPack, ...landPack, ...sounds, ...options.assets }, null, 2)}\n`,
  );
  if (scripts) writeFileSync(join(dir, 'src', 'scripts.ts'), scripts);
  const createOptions = ["parent: 'game'", 'manifest', 'assets'];
  if (scripts) createOptions.push('scripts');
  if (options.sneakPeek) createOptions.push('sneakPeek: {}');
  writeFileSync(
    join(dir, 'src', 'main.ts'),
    [
      "import { createGame } from '@sparkplay/sdk';",
      "import assets from './asset-pack.json';",
      "import manifest from './manifest.json';",
      ...(scripts ? ["import { scripts } from './scripts';"] : []),
      '',
      `createGame({ ${createOptions.join(', ')} });`,
      '',
    ].join('\n'),
  );
  // Link the SDK so the game builds without `pnpm install`.
  mkdirSync(join(dir, 'node_modules', '@sparkplay'), { recursive: true });
  const sdk = join(repoRoot, 'packages', 'sdk');
  symlinkSync(
    relative(join(dir, 'node_modules', '@sparkplay'), sdk),
    join(dir, 'node_modules', '@sparkplay', 'sdk'),
  );
  return { dir, id };
}
