/**
 * Builds a world description into a folder the world player runs (`pnpm world`): the player's
 * page (`packages/world/template`), the world as `public/world.json`, and its art. Every thing
 * the world names is looked up as in the extensibility test; things with a real model get it
 * (from the Kenney packs, or a shrunk generated character in `assets/generated/models` whose
 * file is named after the thing), the rest are drawn as stand-in shapes. Plain code, no model.
 */
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { validateWorld, worldThings, type World } from '@sparkplay/spec';
import { loadLibrary, MODEL_PACKS_DIR, wordsOf, type ModelLibrary } from './models.js';
import { resolveThing } from './worlds.js';

const repoRoot = join(import.meta.dirname, '..', '..', '..');
export const TEMPLATE_DIR = join(repoRoot, 'packages', 'world', 'template');
export const GENERATED_MODELS_DIR = join(repoRoot, 'assets', 'generated', 'models');

export interface ArtPick {
  /** `models/<pack>/<id>.glb` or `models/generated/<id>.glb`. */
  url: string;
  /** Where the file comes from on disk. */
  from: string;
  pack?: string;
}

/**
 * The art for one thing: a generated model named after it ("dragon", "baby dragon" ->
 * `dragon.glb`), else a library model that is the thing itself. Stand-ins don't count: a crate
 * makes a fine platform but a poor sofa.
 */
export function pickArt(
  thing: string,
  library: ModelLibrary,
  generatedDir = GENERATED_MODELS_DIR,
  packsDir = MODEL_PACKS_DIR,
): ArtPick | undefined {
  const words = wordsOf(thing);
  // The thing's own name first ("octopus"), then without plurals, then its last word.
  for (const name of [thing.replace(/[^a-z0-9]+/g, '-'), words.join('-'), words.at(-1)]) {
    const file = name && join(generatedDir, `${name}.glb`);
    if (file && existsSync(file)) return { url: `models/generated/${name}.glb`, from: file };
  }
  const match = resolveThing(thing, library);
  if (!match?.real) return undefined;
  // Kit blocks are ground to stand on in a platformer, not grass or rocks in a world.
  if (/(^|\/|-)(block|cliff)(-|$)/.test(match.model) && !/block|cliff/.test(thing))
    return undefined;
  const [pack, id] = match.model.split('/') as [string, string];
  return {
    url: `models/${pack}/${id}.glb`,
    from: join(packsDir, pack, 'models', `${id}.glb`),
    pack,
  };
}

export interface BuiltWorld {
  dir: string;
  world: World;
  art: Record<string, string | null>;
}

/** Writes the world's folder (replacing it). */
export function buildWorld(
  input: unknown,
  outDir: string,
  library = loadLibrary(),
  generatedDir = GENERATED_MODELS_DIR,
  packsDir = MODEL_PACKS_DIR,
): BuiltWorld {
  const result = validateWorld(input);
  if (!result.ok) throw new Error(`The world doesn't fit the format:\n${result.errors.join('\n')}`);
  const world = result.value;
  rmSync(outDir, { recursive: true, force: true });
  cpSync(TEMPLATE_DIR, outDir, { recursive: true });
  // The page's TypeScript settings, from wherever the folder is.
  writeFileSync(
    join(outDir, 'tsconfig.json'),
    `${JSON.stringify(
      {
        extends: relative(outDir, join(repoRoot, 'tsconfig.base.json')),
        compilerOptions: {
          module: 'ESNext',
          moduleResolution: 'Bundler',
          customConditions: ['source'],
          lib: ['ES2022', 'DOM', 'DOM.Iterable'],
          types: ['vite/client'],
          noEmit: true,
        },
        include: ['src', 'vite.config.ts'],
      },
      null,
      2,
    )}\n`,
  );
  // The workspace packages the page imports.
  for (const pkg of ['world', 'spec']) {
    const link = join(outDir, 'node_modules', '@sparkplay', pkg);
    mkdirSync(dirname(link), { recursive: true });
    symlinkSync(relative(dirname(link), join(repoRoot, 'packages', pkg)), link);
  }
  const art: Record<string, string | null> = {};
  const packs = new Set<string>();
  for (const { thing } of worldThings(world)) {
    if (thing in art) continue;
    const pick = pickArt(thing, library, generatedDir, packsDir);
    art[thing] = pick?.url ?? null;
    if (!pick) continue;
    const to = join(outDir, 'public', pick.url);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(pick.from, to);
    if (pick.pack) packs.add(pick.pack);
  }
  // Each used pack's shared files (its texture and license).
  for (const pack of packs)
    for (const file of library.packs.find((p) => p.id === pack)?.catalog.shared ?? []) {
      const to = join(outDir, 'public', 'models', pack, file.replace(/^models\//, ''));
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(join(packsDir, pack, file), to);
    }
  writeFileSync(join(outDir, 'public', 'world.json'), `${JSON.stringify(world, null, 2)}\n`);
  writeFileSync(join(outDir, 'public', 'art.json'), `${JSON.stringify(art, null, 2)}\n`);
  return { dir: outDir, world, art };
}

/** Most noticed first: you, your pets, your home and coins, landmarks, scenery, furniture. */
function priority(where: string): number {
  if (where === 'player') return 0;
  if (where === 'pets') return 1;
  if (where.startsWith('home ')) return 2;
  if (where === 'coins') return 3;
  if (where.endsWith(' scenery')) return 5;
  if (where.startsWith('furniture')) return 6;
  if (where.includes('/')) return 4;
  return 7;
}

/**
 * The things in a world with no model yet (nothing generated, no real library model), most
 * noticed first, and whether each is a character (the player or a pet) or a prop.
 */
export function worldMissingArt(
  input: unknown,
  library = loadLibrary(),
  generatedDir = GENERATED_MODELS_DIR,
): { thing: string; where: string; character: boolean }[] {
  const result = validateWorld(input);
  if (!result.ok) throw new Error(result.errors.join('\n'));
  const seen = new Set<string>();
  return worldThings(result.value)
    .filter(({ where }) => !where.endsWith(' ground') && where !== 'portals')
    .sort((a, b) => priority(a.where) - priority(b.where))
    .filter(({ thing }) => {
      if (seen.has(thing)) return false;
      seen.add(thing);
      return !pickArt(thing, library, generatedDir);
    })
    .map((t) => ({ ...t, character: t.where === 'pets' || t.where === 'player' }));
}
