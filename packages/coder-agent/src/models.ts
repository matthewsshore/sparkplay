/**
 * 3D models for built games. A 3D game's launch gets real models from the model packs in
 * `assets/packs` (one folder per kit, listed in `index.json`): each slot is matched to a model
 * by its kind and the words in its name (`gold-coin` -> a gold coin, `cat` -> the cat,
 * `castle-wall` -> a castle wall). Plain code, no model calls: the same manifest always gets the
 * same models. Slots with no good match keep their placeholder shape. Sneak peeks never get
 * models.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { GameDesign, GameManifest, GameMood, GameSpec, Motion } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { pickBackdrop, placeOf } from './backdrops.js';
import { flatPatch } from '@sparkplay/sdk/headless';
import { pickTheme, THEME_FRIENDS, walksAround } from './themes.js';

export const MODEL_PACKS_DIR = join(repoRoot, 'assets', 'packs');

/** Plain colours: they describe a thing but never say what it is (gold, silver, bronze do: coins). */
const COLOR_WORDS = new Set([
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'white',
  'black',
  'gray',
  'grey',
  'brown',
  'teal',
]);

/** Slot kinds that can have a model. */
/** Every kind of slot a model can fill (a made piece fits wherever its name does). */
export const MODEL_KINDS = ['hero', 'enemy', 'collectible', 'hazard', 'terrain'] as const;
export type ModelKind = (typeof MODEL_KINDS)[number];

export interface ModelEntry {
  id: string;
  kinds: ModelKind[];
  words: string[];
  /** Made for another world: matched only to a slot that names all its words. */
  whole?: boolean;
}

export interface ModelCatalog {
  name: string;
  /** Files every game using this pack needs (shared texture, license), relative to the pack. */
  shared: string[];
  models: ModelEntry[];
}

export interface ModelLibrary {
  /** Packs in search order. */
  packs: { id: string; catalog: ModelCatalog }[];
}

/**
 * A model made for one game from the kid's own idea (picture → Tripo → shrink): a GLB file and
 * the kinds and words it answers to. The player's made hero always takes the player's slot;
 * other made models (a friend or a danger) are matched by their words before the library.
 */
/** Generated models (Tripo, shrunk): one GLB per thing, named after it. */
export const GENERATED_MODELS_DIR = join(repoRoot, 'assets', 'generated', 'models');

/**
 * The generated models (`assets/generated/models`, made with `pnpm tripo` and `pnpm shrink`) as
 * made models, so a game gets the unicorn or dragon Pixel's cards show. Named after the thing,
 * so they match like the kid's own things: only a slot that names the thing itself.
 */
export function generatedModels(dir: string = GENERATED_MODELS_DIR): MadeModel[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.glb'))
    .sort()
    .map((f) => {
      const name = f.slice(0, -'.glb'.length);
      return {
        id: `generated-${name}`,
        file: join(dir, f),
        kinds: [...MODEL_KINDS],
        words: wordsOf(name),
      };
    });
}

/**
 * Whether a made model (named from free words: a world's "candy cane arch") is the thing a slot
 * draws: the slot names the thing itself (the model's last word is a name's last word) or
 * shares two of its words (or, for one made for another world, names all of them). One shared
 * word isn't enough: in a candy world every slot says
 * "candy", and the candies must not all become arches.
 */
export function madeModelFits(
  model: readonly string[],
  words: ReadonlySet<string>,
  heads: ReadonlySet<string>,
  whole = false,
): boolean {
  if (whole) return model.length > 0 && model.every((w) => words.has(w));
  const head = model.at(-1);
  if (head !== undefined && heads.has(head)) return true;
  return model.length >= 2 && model.filter((w) => words.has(w)).length >= 2;
}

export interface MadeModel {
  id: string;
  /** The GLB on disk (a PNG for a `sprite`). */
  file: string;
  kinds: ModelKind[];
  words: string[];
  /** The kid's hero: drawn for the player whatever its slot is called. */
  player?: boolean;
  /**
   * Made for another world (the shared library): matched only to a slot that names all its
   * words, so one world's "candy castle" isn't a spooky game's castle.
   */
  whole?: boolean;
  /**
   * A flat picture, not a model: the kid's picked hero (`player`) or a piece they named, cut
   * out of its picture as a sprite (`cutOutSprite`) and drawn in flat (2D) games only
   * (`attachSprites`). 3D games skip it.
   */
  sprite?: boolean;
  /** It moves but has no animations: how the SDK moves it in code (`withMotions`). */
  motion?: Motion;
}

/** Behaviors that make an entity go somewhere or act alive. */
const ALIVE = new Set(['follow', 'chase', 'patrol', 'shoot', 'defeatable']);

/**
 * The game with each moving slot drawn by a made model without animations told how to move it
 * (`motion`), from the asset pack `attachModels` gave. Scenery and things to collect made from the
 * same model stay as they are.
 */
export function withMotions(
  manifest: GameManifest,
  pack: Readonly<Record<string, string>>,
  made: readonly MadeModel[] = [],
): GameManifest {
  const motions = new Map<string, Motion>(
    made.flatMap((m) => (m.motion ? [[`models/${MADE_PACK}/${m.id}.glb`, m.motion] as const] : [])),
  );
  const alive = (slot: string, kind: string) =>
    kind === 'hero' ||
    kind === 'enemy' ||
    Object.entries(manifest.entities).some(
      ([id, e]) =>
        e.asset === slot && (id === manifest.player || e.behaviors.some((b) => ALIVE.has(b.type))),
    );
  const assets = Object.entries(manifest.assets).map(([slot, def]) => {
    const motion = motions.get(pack[slot] ?? '');
    return [
      slot,
      motion && def.kind !== 'sfx' && def.kind !== 'music' && alive(slot, def.kind)
        ? { ...def, motion }
        : def,
    ] as const;
  });
  return { ...manifest, assets: Object.fromEntries(assets) };
}

/** A picked model: `pack/model`. */
export type ModelRef = `${string}/${string}`;

export function loadLibrary(dir: string = MODEL_PACKS_DIR): ModelLibrary {
  const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as { packs: string[] };
  return {
    packs: index.packs.map((id) => ({
      id,
      catalog: JSON.parse(readFileSync(join(dir, id, 'catalog.json'), 'utf8')) as ModelCatalog,
    })),
  };
}

/** Every word the library's models answer to (for the looks judge), sorted. */
export function libraryWords(library: ModelLibrary = loadLibrary()): string[] {
  return [
    ...new Set(
      library.packs
        .flatMap((p) => p.catalog.models.flatMap((m) => m.words))
        .filter((w) => !COLOR_WORDS.has(w)),
    ),
  ].sort();
}

/** Lowercase words in a name, with simple plurals made singular ("gold-coins" -> gold, coin). */
export function wordsOf(name: string): string[] {
  return name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

/**
 * Words that say a thing is ground without saying what kind ("ground", "floor", "wall"): a
 * terrain slot isn't matched on these, so it gets the kit piece that fits the place instead of
 * the same grass block in the snow, the castle and space.
 */
const GENERIC_TERRAIN_WORDS = new Set([
  'ground',
  'floor',
  'land',
  'terrain',
  'block',
  'base',
  'path',
  'track',
  'step',
  'tile',
  'wall',
  'platform',
  'ledge',
  'level',
  'street',
  'road',
  'sidewalk',
]);

/** The words a slot is matched by, from its names (its id and those of what draws it). */
export function slotWords(
  names: readonly string[],
  kind: ModelKind,
): { words: Set<string>; heads: Set<string> } {
  // A colour alone never picks a model: a "green-dragon" is not the green blob character.
  // Nor does a generic ground word: "ground" in a snowy level isn't the grass block.
  const plain = (w: string) =>
    !COLOR_WORDS.has(w) && !(kind === 'terrain' && GENERIC_TERRAIN_WORDS.has(w));
  return {
    words: new Set(names.flatMap(wordsOf).filter(plain)),
    // The last word of a name is the thing itself: a "ninja-cat" is a cat, a "gold-coin" a coin,
    // a "lava-knight" a knight. It counts double.
    heads: new Set(
      names.map((n) => wordsOf(n).at(-1)).filter((w): w is string => w !== undefined && plain(w)),
    ),
  };
}

const STREET_WORDS = new Set(['street', 'road', 'sidewalk']);

/** Plain blocks of ground, whatever name picked them ("dirt", "grass"). */
const GROUND_BLOCKS = new Set<string>([
  'kenney-platformer-3d/block-grass',
  'kenney-platformer-3d/block-snow',
  'kenney-nature/ground-grass',
]);

/**
 * Ground that fits each place, for terrain with no specific model: blocks to stand on in a
 * side view, and walls or obstacles (hedges, castle walls) in a walk-around game.
 */
const GROUND_FOR_PLACE: Record<string, { side?: ModelRef; walk?: ModelRef }> = {
  forest: { side: 'kenney-platformer-3d/block-grass', walk: 'kenney-nature/plant-bush-large' },
  jungle: { side: 'kenney-platformer-3d/block-grass', walk: 'kenney-nature/plant-bush-large' },
  meadow: { side: 'kenney-platformer-3d/block-grass', walk: 'kenney-nature/plant-bush-large' },
  snow: { side: 'kenney-platformer-3d/block-snow', walk: 'kenney-platformer-3d/block-snow' },
  // Clouds: the snow block is white and soft-looking.
  sky: { side: 'kenney-platformer-3d/block-snow' },
  castle: { side: 'kenney-platformer-3d/brick', walk: 'kenney-castle/wall' },
  space: { side: 'kenney-space/platform-large', walk: 'kenney-space/platform-large' },
  // No sand in the library: wooden planks like a pier, and rocks to walk around.
  beach: { side: 'kenney-platformer-3d/platform', walk: 'kenney-nature/rock-large-a' },
  'space-station': { walk: 'kenney-space-station/wall' },
};

/** The ground piece that fits the game's place (its theme, backdrop or names), if any. */
export function groundFor(manifest: GameManifest): ModelRef | undefined {
  const walk = walksAround(manifest);
  let place = manifest.display?.theme ?? manifest.display?.backdrop ?? placeOf(manifest);
  // "sky" is also the backdrop when the place is unclear (and a city has a sky too): clouds only
  // when the game is about clouds or rainbows; otherwise plain grass.
  const names = [manifest.title, ...manifest.scenes.map((sc) => sc.id)].flatMap(wordsOf);
  if (place === 'sky' && !names.some((w) => w === 'cloud' || w === 'rainbow')) place = 'meadow';
  const pieces = place ? GROUND_FOR_PLACE[place] : undefined;
  return walk ? pieces?.walk : pieces?.side;
}

/**
 * Picks a model for each slot that can have one: slot id -> `pack/model`. A character (a model
 * that can be a hero) is never shared between the hero and enemies, so kids can tell them
 * apart. On a tie, a pack the game already uses wins (things look like they belong together),
 * then the pack listed first.
 */
export function pickModels(
  manifest: GameManifest,
  library: ModelLibrary,
  /** Filled with the terrain slots given plain ground (a ground block, nothing named for them). */
  plainGround?: Set<string>,
  /**
   * Never a placeholder shape for a piece of the game (a game on a world's land, where a colored
   * box among the made models looks broken): a slot with no match gets a plain stand-in for
   * what it does (`STAND_INS`). Decorations (no behaviors) get none: they are left out instead
   * (`withoutShapes`).
   */
  options: { noShapes?: boolean } = {},
): Record<string, ModelRef> {
  const picks: Record<string, ModelRef> = {};
  const usedCharacters = new Set<string>();
  // A themed game's scenery comes from its theme's kit first (things look like they belong).
  const theme = manifest.display?.theme;
  const themePacks = new Set(theme ? THEME_FRIENDS[theme] : []);
  const usedPacks = new Set<string>();
  const all: { ref: ModelRef; pack: string; model: ModelEntry }[] = library.packs.flatMap(
    ({ id: pack, catalog }) =>
      catalog.models.map((model) => ({ ref: `${pack}/${model.id}` as const, pack, model })),
  );
  const isCharacter = (ref: string) =>
    all.find((m) => m.ref === ref)?.model.kinds.includes('hero') ?? false;
  const usersOf = (slot: string) =>
    Object.entries(manifest.entities).filter(([, e]) => e.asset === slot);
  /**
   * The kind a slot is matched as: its own kind, except that a `ui` slot drawing the player
   * counts as the hero, and one drawing something that chases or patrols as an enemy (coders
   * sometimes file characters under `ui`).
   */
  const kindOf = (slot: string, kind: string): ModelKind | undefined => {
    if ((MODEL_KINDS as readonly string[]).includes(kind)) return kind as ModelKind;
    if (kind !== 'ui') return undefined;
    const users = usersOf(slot);
    if (users.some(([id]) => id === manifest.player)) return 'hero';
    const moves = users.some(([, e]) =>
      e.behaviors.some((b) => b.type === 'chase' || b.type === 'patrol'),
    );
    return moves ? 'enemy' : undefined;
  };
  // The hero first, so enemies get different characters.
  const slots = Object.entries(manifest.assets)
    .map(([slot, def]) => ({ slot, kind: kindOf(slot, def.kind) }))
    .filter((e): e is { slot: string; kind: ModelKind } => e.kind !== undefined)
    .sort((a, b) => Number(b.kind === 'hero') - Number(a.kind === 'hero'));
  const walk = walksAround(manifest);
  for (const { slot, kind } of slots) {
    // Water and paths in a walk-around game take only a model that is one itself (a made "mud
    // puddle"), else they're flat patches in their own color: a "garden-path" isn't a row of
    // garden bushes.
    const flat = walk && flatPatch(slot, kind) !== undefined;
    const def = { kind };
    const users = usersOf(slot);
    const names = [slot, ...users.map(([id]) => id)];
    const { words, heads } = slotWords(names, kind);
    let best: ModelRef | undefined;
    let bestScore = 0;
    for (const { ref, pack, model } of all) {
      if (!model.kinds.includes(def.kind) || (isCharacter(ref) && usedCharacters.has(ref)))
        continue;
      if (pack === MADE_PACK && !madeModelFits(model.words, words, heads, model.whole)) continue;
      if (flat && flatPatch(model.words.join('-'), kind) === undefined) continue;
      const matches =
        model.words.filter((w) => words.has(w)).length +
        model.words.filter((w) => heads.has(w)).length;
      if (matches === 0) continue;
      // Ties go to the theme's kits, then to a pack the game already uses (never past a better
      // match: a whole extra word always wins).
      const score = matches + (themePacks.has(pack) ? 0.75 : usedPacks.has(pack) ? 0.5 : 0);
      if (score > bestScore) {
        best = ref;
        bestScore = score;
      }
    }
    let pick = best;
    if (!pick && !flat && def.kind === 'terrain') {
      // One-way platforms look like platforms; other ground like ground.
      const oneWay = users.some(([, e]) =>
        e.behaviors.some((b) => b.type === 'solid' && 'oneWay' in b && b.oneWay === true),
      );
      const platform: ModelRef = 'kenney-platformer-3d/platform';
      // Only things named as ground get ground: a pumpkin or a pond filed as terrain keeps its
      // shape rather than turning into a wall.
      const groundLike = names.some((n) => wordsOf(n).some((w) => GENERIC_TERRAIN_WORDS.has(w)));
      // Streets and roads are stone wherever they are (there's no city place).
      const street = names.some((n) => wordsOf(n).some((w) => STREET_WORDS.has(w)));
      const fits = oneWay
        ? platform
        : street
          ? 'kenney-platformer-3d/brick'
          : groundLike
            ? groundFor(manifest)
            : undefined;
      if (fits && all.some((m) => m.ref === fits)) pick = fits;
    }
    // Ground with nothing special about it: no model named for the slot beyond ground (the
    // place's block), or a grass or snow block. A world's look covers it with its own ground; a
    // one-way platform keeps its plank, and a log, a palm or a castle wall keeps its model.
    if (
      def.kind === 'terrain' &&
      pick &&
      (GROUND_BLOCKS.has(pick) || (pick !== best && pick !== 'kenney-platformer-3d/platform'))
    )
      plainGround?.add(slot);
    // No good match: the slot keeps its placeholder shape. A wrong model (a person for a
    // dinosaur) is worse than a colored shape, and the coder can't change the platform's pick.
    if (!pick) continue;
    picks[slot] = pick;
    usedPacks.add(pick.split('/')[0]!);
    if (isCharacter(pick)) usedCharacters.add(pick);
  }
  if (!options.noShapes) return picks;
  const has = new Set(all.map((m) => m.ref));
  const taken = new Set(Object.values(picks));
  for (const [slot, def] of Object.entries(manifest.assets)) {
    if (picks[slot] || !isImageSlotKind(def.kind)) continue;
    if (walk && flatPatch(slot, def.kind) !== undefined) continue;
    const role = roleOf(manifest, slot);
    if (!role) continue;
    const choices = STAND_INS[role].filter((ref) => has.has(ref));
    // A character not used yet (kids tell them apart), else the first one.
    const pick = choices.find((ref) => !taken.has(ref) && !usedCharacters.has(ref)) ?? choices[0];
    if (!pick) continue;
    picks[slot] = pick;
    taken.add(pick);
    if (isCharacter(pick)) usedCharacters.add(pick);
  }
  return picks;
}

/** What a piece does in the game, for its stand-in model. */
type Role =
  | 'hero'
  | 'pet'
  | 'enemy'
  | 'collectible'
  | 'power-up'
  | 'goal'
  | 'hazard'
  | 'moving-hazard'
  | 'shot'
  | 'ground';

/**
 * Plain stand-ins by what a piece does, first choice first: used only when nothing in the
 * library matches its name, in a game where a placeholder shape would look broken. They say
 * what the piece does (a star to collect, spikes that hurt), never what it is.
 */
export const STAND_INS: Record<Role, readonly ModelRef[]> = {
  hero: [
    'kenney-platformer-3d/character-oobi',
    'kenney-platformer-3d/character-oodi',
    'kenney-platformer-3d/character-ooli',
  ],
  pet: [
    'kenney-cube-pets/animal-dog',
    'kenney-cube-pets/animal-cat',
    'kenney-cube-pets/animal-bunny',
  ],
  enemy: [
    'kenney-platformer-3d/character-oozi',
    'kenney-platformer-3d/character-oopi',
    'kenney-platformer-3d/character-ooli',
    'kenney-platformer-3d/character-oodi',
  ],
  collectible: [
    'kenney-platformer-3d/star',
    'kenney-platformer-3d/jewel',
    'kenney-platformer-3d/coin-gold',
  ],
  'power-up': ['kenney-platformer-3d/heart', 'kenney-platformer-3d/jewel'],
  goal: ['kenney-platformer-3d/flag'],
  hazard: ['kenney-platformer-3d/trap-spikes', 'kenney-platformer-3d/trap-spikes-large'],
  'moving-hazard': ['kenney-platformer-3d/spike-block', 'kenney-platformer-3d/saw'],
  shot: ['kenney-platformer-3d/bomb', 'kenney-platformer-3d/star'],
  ground: ['kenney-platformer-3d/platform'],
};

/** Image slot kinds a model can draw (everything but backgrounds). */
function isImageSlotKind(kind: string): boolean {
  return (MODEL_KINDS as readonly string[]).includes(kind) || kind === 'ui';
}

/**
 * What the entities drawing a slot do, or undefined for a decoration (nothing but looks) or a
 * slot nothing draws.
 */
function roleOf(manifest: GameManifest, slot: string): Role | undefined {
  const users = Object.entries(manifest.entities).filter(([, e]) => e.asset === slot);
  if (users.length === 0) return undefined;
  const types = new Set(users.flatMap(([, e]) => e.behaviors.map((b) => b.type)));
  const ids = new Set(users.map(([id]) => id));
  if (ids.has(manifest.player)) return 'hero';
  const goal = [manifest.rules.win, ...manifest.scenes.map((sc) => sc.win)].some(
    (w) => w?.type === 'reach-goal' && ids.has(w.entity),
  );
  if (goal) return 'goal';
  const shot = Object.values(manifest.entities).some((e) =>
    e.behaviors.some((b) => (b.type === 'shoot' || b.type === 'blaster') && ids.has(b.projectile)),
  );
  if (shot) return 'shot';
  if (types.has('power-up')) return 'power-up';
  if (types.has('collectible')) return 'collectible';
  const moves = ['chase', 'patrol', 'flying', 'shoot', 'defeatable'].some((t) =>
    types.has(t as never),
  );
  if (types.has('hazard')) return moves ? 'moving-hazard' : 'hazard';
  if (moves) return 'enemy';
  if (types.size === 1 && types.has('follow')) return 'pet';
  if (types.size === 0)
    return referencedIds(manifest).some((id) => ids.has(id)) ? 'collectible' : undefined;
  return manifest.assets[slot]?.kind === 'terrain' ? 'ground' : 'collectible';
}

/** Every entity id the rules, a scene's win or a behavior names (a goal, a spawner's target). */
function referencedIds(manifest: GameManifest): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string') {
      if (v in manifest.entities) out.push(v);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(manifest.rules);
  for (const scene of manifest.scenes) walk(scene.win);
  for (const entity of Object.values(manifest.entities)) walk(entity.behaviors);
  return out;
}

/**
 * A game with no placeholder shapes (a game on a world's land): decorations whose slot has no
 * model (`drawn`) are left out of every scene and the scattered scenery, rather than standing
 * there as colored boxes. Pieces that do something always have a model (`pickModels` with
 * `noShapes`).
 */
export function withoutShapes(manifest: GameManifest, drawn: ReadonlySet<string>): GameManifest {
  const needed = new Set(referencedIds(manifest));
  const bare = (entity: string) => {
    const e = manifest.entities[entity];
    return (
      e !== undefined &&
      e.asset !== undefined &&
      !drawn.has(e.asset) &&
      e.behaviors.length === 0 &&
      entity !== manifest.player &&
      !needed.has(entity)
    );
  };
  const keepField = (f: { slot: string }) => drawn.has(f.slot);
  return {
    ...manifest,
    scenes: manifest.scenes.map((scene) => {
      const ground = scene.ground;
      return {
        ...scene,
        spawns: scene.spawns.filter((sp) => !bare(sp.entity)),
        ...(ground && {
          ground: {
            ...ground,
            ...(ground.around?.scatter && {
              around: { ...ground.around, scatter: ground.around.scatter.filter(keepField) },
            }),
            ...(ground.endless?.scatter && {
              endless: { ...ground.endless, scatter: ground.endless.scatter.filter(keepField) },
            }),
          },
        }),
      };
    }),
  };
}

/**
 * The game drawn the way the Game Director's design says: its view, its camera (from above, or
 * behind as the default) and the theme or backdrop it picked, where the game's movement allows
 * them (themes dress walk-around games, backdrops side-view ones).
 */
export function withDesignLook(
  manifest: GameManifest,
  design: GameDesign | undefined,
): GameManifest {
  if (!design) return manifest;
  const look = design.look;
  const walks = walksAround(manifest);
  const display = { ...manifest.display, view: look.view };
  if (look.camera === 'above') display.camera = 'above';
  else delete display.camera;
  if (look.view === '3d' && walks && look.theme) display.theme = look.theme;
  if (look.view === '3d' && !walks && look.backdrop) display.backdrop = look.backdrop;
  if (look.view === '3d') display.mood = look.mood;
  return { ...manifest, display };
}

/** A landscape screen for 3D walk-around games (PLANNING.md, 2026-11-24). */
export const LANDSCAPE = { width: 1280, height: 720 } as const;

/**
 * 3D walk-around games are landscape: a world you look across reads best wide (Matt,
 * 2026-11-24). The level keeps its size and layout (each scene keeps the size it was written
 * for), and the camera follows the hero where the level no longer fits the screen. Other games
 * keep their shape.
 */
export function withLandscape(manifest: GameManifest): GameManifest {
  if (manifest.display?.view !== '3d' || !walksAround(manifest)) return manifest;
  const was = {
    width: manifest.display.width ?? 720,
    height: manifest.display.height ?? 1280,
  };
  if (was.width >= was.height) return manifest;
  const scenes = manifest.scenes.map((scene) => {
    const size = scene.size ?? was;
    const bigger = size.width > LANDSCAPE.width || size.height > LANDSCAPE.height;
    return {
      ...scene,
      size,
      ...(bigger && !scene.camera && { camera: { follow: manifest.player } }),
    };
  });
  return { ...manifest, display: { ...manifest.display, ...LANDSCAPE }, scenes };
}

/** Words for each mood, checked in this order; a game with none of them is `bright`. */
const MOOD_WORDS: [GameMood, string[]][] = [
  [
    'spooky',
    [
      'spooky',
      'haunted',
      'ghost',
      'halloween',
      'night',
      'dark',
      'zombie',
      'witch',
      'skeleton',
      'vampire',
      'graveyard',
      'monster',
    ],
  ],
  [
    'space',
    [
      'space',
      'planet',
      'galaxy',
      'rocket',
      'alien',
      'astronaut',
      'moon',
      'asteroid',
      'orbit',
      'spaceship',
      'mar',
    ],
  ],
  [
    'adventure',
    [
      'castle',
      'jungle',
      'knight',
      'pirate',
      'treasure',
      'dragon',
      'lava',
      'volcano',
      'temple',
      'dungeon',
      'quest',
      'desert',
      'mountain',
    ],
  ],
  [
    'cozy',
    [
      'home',
      'house',
      'kitchen',
      'cozy',
      'cottage',
      'garden',
      'farm',
      'bakery',
      'bedroom',
      'cafe',
      'candy',
      'cake',
    ],
  ],
  [
    'calm',
    [
      'ocean',
      'sea',
      'underwater',
      'reef',
      'cloud',
      'lake',
      'beach',
      'island',
      'peaceful',
      'pond',
      'rainbow',
    ],
  ],
  ['silly', ['silly', 'funny', 'goofy', 'crazy', 'clown', 'jelly', 'slime', 'bounce', 'wobbly']],
];

/** The mood that fits a game's words (its place first, then its story); `bright` by default. */
export function pickMood(manifest: GameManifest, spec: GameSpec | undefined): GameMood {
  const words = (texts: (string | undefined)[]) =>
    new Set(texts.flatMap((t) => (t ? wordsOf(t) : [])));
  const place = words([spec?.flavor.setting?.value, ...manifest.scenes.map((s) => s.id)]);
  const story = words([
    spec?.flavor.title?.value,
    manifest.title,
    spec?.core?.goal?.value,
    spec?.core?.hero?.role?.value,
  ]);
  for (const found of [place, story])
    for (const [mood, list] of MOOD_WORDS) if (list.some((w) => found.has(w))) return mood;
  return 'bright';
}

/**
 * Copies the picked models (and each used pack's shared files) into the game folder as
 * `public/models/<pack>/...` and returns the asset pack entries (slot id -> relative URL).
 * Each pack keeps its own folder, so packs whose textures share a file name never collide.
 */
/** The pack id made models are copied under (`public/models/made/<id>.glb`). */
export const MADE_PACK = 'made';

export function attachModels(
  manifest: GameManifest,
  gameDir: string,
  dir: string = MODEL_PACKS_DIR,
  kidMade: readonly MadeModel[] = [],
  generatedDir: string = GENERATED_MODELS_DIR,
  /** Filled with the terrain slots given plain ground (see `pickModels`). */
  plainGround?: Set<string>,
  /** No placeholder shapes for the game's pieces (see `pickModels`). */
  options: { noShapes?: boolean } = {},
): Record<string, string> {
  // The kid's own models first (they win ties), then the generated ones Pixel's cards show.
  const made = [...kidMade.filter((m) => !m.sprite), ...generatedModels(generatedDir)];
  if (!existsSync(join(dir, 'index.json')) && made.length === 0) return {};
  const packs0 = existsSync(join(dir, 'index.json')) ? loadLibrary(dir).packs : [];
  // Made models are searched first, so on a tie the kid's own model wins.
  const library: ModelLibrary = {
    packs: [
      ...(made.length
        ? [
            {
              id: MADE_PACK,
              catalog: {
                name: 'Made for this game',
                shared: [],
                models: made
                  .filter((m) => !m.player)
                  .map(({ id, kinds, words, whole }) => ({
                    id,
                    kinds,
                    words,
                    ...(whole && { whole }),
                  })),
              },
            },
          ]
        : []),
      ...packs0,
    ],
  };
  const picks = pickModels(manifest, library, plainGround, options);
  // The kid's made hero is the player, whatever the slot is called.
  const hero = made.find((m) => m.player);
  const playerSlot = manifest.entities[manifest.player]?.asset;
  if (hero && playerSlot) picks[playerSlot] = `${MADE_PACK}/${hero.id}`;
  const out = join(gameDir, 'public', 'models');
  const copy = (pack: string, rel: string) => {
    if (pack === MADE_PACK) {
      const model = made.find((m) => `models/${m.id}.glb` === rel)!;
      const to = join(out, MADE_PACK, `${model.id}.glb`);
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(model.file, to);
      return;
    }
    // `models/x` lands in `public/models/<pack>/x`; other files (the license) beside them.
    const to = join(out, pack, rel.replace(/^models\//, ''));
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(join(dir, pack, rel), to);
  };
  const packs = new Set(Object.values(picks).map((ref) => ref.split('/')[0]!));
  for (const pack of packs) {
    for (const file of library.packs.find((p) => p.id === pack)?.catalog.shared ?? [])
      copy(pack, file);
  }
  const assetPack: Record<string, string> = {};
  for (const [slot, ref] of Object.entries(picks)) {
    const [pack, id] = ref.split('/') as [string, string];
    copy(pack, `models/${id}.glb`);
    assetPack[slot] = `models/${pack}/${id}.glb`;
  }
  return assetPack;
}

/**
 * The game drawn the way the plan says (`flavor.view`, `flavor.camera`): the platform sets
 * `display.view` and `display.camera` rather than trusting the coder to copy them, and gives a
 * 3D walk-around game a world theme when its setting has one (`display.theme`), and a 3D
 * side-view game a backdrop that fits its place (`display.backdrop`). A plan without
 * a look leaves the manifest as written.
 */
export function withSpecView(manifest: GameManifest, spec: GameSpec | undefined): GameManifest {
  const view = spec?.flavor.view?.value ?? manifest.display?.view;
  // One look for the whole game: the coder's mood if it set one, else one from the kid's words.
  const mood = view === '3d' ? (manifest.display?.mood ?? pickMood(manifest, spec)) : undefined;
  // A walk-around game the kid wants seen from above; behind the hero is the 3D default.
  const camera = spec?.flavor.camera?.value === 'above' ? 'above' : manifest.display?.camera;
  const theme = view === '3d' ? (pickTheme(manifest, spec) ?? manifest.display?.theme) : undefined;
  const backdrop = view === '3d' ? pickBackdrop(manifest, spec) : undefined;
  const display = {
    ...manifest.display,
    ...(view && { view }),
    ...(camera && { camera }),
    ...(theme && { theme }),
    ...(backdrop && { backdrop }),
    ...(mood && { mood }),
  };
  if (!theme) delete display.theme;
  if (!backdrop) delete display.backdrop;
  const same = (['view', 'camera', 'theme', 'backdrop', 'mood'] as const).every(
    (k) => manifest.display?.[k] === display[k],
  );
  if (same) return manifest;
  return { ...manifest, display };
}
