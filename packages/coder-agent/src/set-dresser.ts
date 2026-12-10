/**
 * The set dresser (looks step 2c, TASKS "Looks to 7"): plain code that dresses every 3D
 * walk-around world from its place, the same way for every game, so a world never depends on how
 * much scenery the coder remembered (3 to 7 of 15 benchmark games had none, 2026-12-10).
 *
 * - The place's kit: the coder's own decorations (terrain nothing does anything with) and the
 *   design's scenery things (the Director names 3-5 a kid would know the place by), kept only
 *   when the model library has a model for them: a colored shape is what the looks judge
 *   calls a stand-in.
 * - Each scene is topped up to a density that fits its size, along its side and far edges (the
 *   camera looks from behind the hero, so never along the near edge unless it looks from above),
 *   clear of the start and of everything placed. Decorations are never solid, so they can't
 *   block a path or trap anyone (TASKS 255); nothing the coder placed moves or goes.
 *
 * Runs on the coder's manifest before the game is written, so QA sees the game as kids get it.
 * Worlds laid out on a made land (`withGround`), themed rooms and scenes with a tile map or
 * generated levels keep their own dressing.
 */
import type { GameDesign, GameManifest, Scene, Spawn } from '@sparkplay/spec';
import {
  COLOR_WORDS,
  GENERIC_TERRAIN_WORDS,
  isTheThing,
  loadLibrary,
  MADE_PACK,
  mainWordOf,
  pickModels,
  wordsOf,
  type ModelLibrary,
} from './models.js';
import { walksAround } from './themes.js';
import { SCENERY_SIZES } from './ground-layout.js';

/** About one decoration per this many square pixels of play area... */
const AREA_PER_DECORATION = 45_000;
/** ...and at least this many, at most this many, per scene. */
const DRESSING = { min: 8, max: 36 } as const;
/** Spawns a scene may have (the schema allows 200; leave room). */
const MAX_SPAWNS = 190;
/** The band along an edge that gets dressed, as a share of the scene's shorter side. */
const EDGE_BAND = 0.2;
/** Clear space round the hero's start, and round everything placed (world pixels). */
const CLEAR = { start: 160, placed: 80, decoration: 70 } as const;
/** Seen from behind, decorations stand at least this far ahead of the start (world pixels). */
const BEHIND_CLEAR = 140;
/** Large things are landmarks: at most this share of what's added. */
const LARGE_SHARE = 0.25;

interface Point {
  x: number;
  y: number;
}

/** A kind of decoration the place is dressed with: its slot, entity and size. */
export interface KitThing {
  entity: string;
  size: keyof typeof SCENERY_SIZES;
}

const isDecoration = (manifest: GameManifest, id: string) => {
  const entity = manifest.entities[id];
  return (
    id !== manifest.player &&
    entity !== undefined &&
    entity.behaviors.length === 0 &&
    entity.asset !== undefined &&
    manifest.assets[entity.asset]?.kind === 'terrain'
  );
};

/** A decoration's size from how big it's drawn (the coder's) or the design says. */
const sizeOf = (pixels: number): KitThing['size'] =>
  pixels >= 150 ? 'large' : pixels >= 70 ? 'medium' : 'small';

/**
 * The manifest with the design's scenery things it lacks added as decorations (slot and
 * entity), and the place's kit: every decoration the library has a model for.
 */
export function placeKit(
  manifest: GameManifest,
  design: GameDesign | undefined,
  library: ModelLibrary = loadLibrary(),
  extra: readonly string[] = [],
): { manifest: GameManifest; kit: KitThing[] } {
  const assets = { ...manifest.assets };
  const entities = { ...manifest.entities };
  const things = [
    ...(design?.things ?? []),
    ...extra.map((id) => ({ id, role: 'scenery', size: 'medium' as const })),
  ];
  for (const thing of things) {
    if (thing.role !== 'scenery' || thing.id in entities || thing.id in assets) continue;
    const pixels = SCENERY_SIZES[thing.size].pixels;
    assets[thing.id] = { kind: 'terrain', placeholder: { shape: 'circle', color: '#7aa860' } };
    entities[thing.id] = {
      asset: thing.id,
      size: { width: pixels, height: pixels },
      behaviors: [],
    };
  }
  const picks = pickModels({ ...manifest, assets, entities }, library);
  // Only things the library has a model of: a colored shape, or a stand-in (a crate for a
  // dresser) repeated over the world, is what the looks judge marks down.
  const drawn = (id: string) => {
    const slot = entities[id]?.asset ?? '';
    const ref = picks[slot];
    return ref !== undefined && isTheThing(slot, ref, library);
  };
  // A design thing the library can't draw stays out.
  for (const id of Object.keys(entities))
    if (!(id in manifest.entities) && !drawn(id)) {
      delete entities[id];
      delete assets[id];
    }
  const withKit = { ...manifest, assets, entities };
  const kit = Object.keys(entities)
    .filter((id) => isDecoration(withKit, id) && drawn(id))
    .map((id) => {
      const size = entities[id]!.size;
      return { entity: id, size: sizeOf(size ? Math.max(size.width, size.height) : 100) };
    });
  return { manifest: withKit, kit };
}

/** A small seeded random source (build time, but the same game always gets the same dressing). */
function seeded(text: string): () => number {
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Whether a scene is one the dresser dresses (its own floor, no maze, no made land). */
function dressable(scene: Scene): boolean {
  return !scene.ground && !scene.tiles && !scene.generate?.length;
}

/** One scene topped up with the kit along its edges. */
function dressScene(
  manifest: GameManifest,
  scene: Scene,
  kit: readonly KitThing[],
  random: () => number,
  density = 1,
): Scene {
  const width = scene.size?.width ?? manifest.display?.width ?? 720;
  const height = scene.size?.height ?? manifest.display?.height ?? 1280;
  const placed: Point[] = [];
  let start: Point | undefined;
  let decorations = 0;
  for (const spawn of scene.spawns) {
    if (spawn.place === 'at') {
      if (spawn.entity === manifest.player) start = { x: spawn.x, y: spawn.y };
      else placed.push({ x: spawn.x, y: spawn.y });
    }
    if (isDecoration(manifest, spawn.entity)) decorations += spawn.place === 'at' ? 1 : spawn.count;
  }
  const target = Math.round(
    density *
      Math.min(
        DRESSING.max,
        Math.max(DRESSING.min, Math.round((width * height) / AREA_PER_DECORATION)),
      ),
  );
  const room = Math.min(target - decorations, MAX_SPAWNS - scene.spawns.length);
  if (room <= 0) return scene;
  // Candidate spots: a jittered grid over the band along the side and far edges (and the near
  // edge when the camera looks from above), never right against the wall.
  const band = Math.min(width, height) * EDGE_BAND;
  const above = manifest.display?.camera === 'above';
  const step = 60;
  const spots: Point[] = [];
  for (let y = step / 2; y < height; y += step)
    for (let x = step / 2; x < width; x += step) {
      const p = {
        x: Math.min(width - 24, Math.max(24, x + (random() - 0.5) * step * 0.8)),
        y: Math.min(height - 24, Math.max(24, y + (random() - 0.5) * step * 0.8)),
      };
      const nearEdge =
        p.x < band || p.x > width - band || p.y < band || (above && p.y > height - band);
      // Seen from behind, nothing beside or behind the start: up close to the camera a
      // decoration fills the screen and hides the hero (TASKS 255).
      const ahead = above || p.y < (start?.y ?? height) - BEHIND_CLEAR;
      if (nearEdge && ahead) spots.push(p);
    }
  // Shuffled, so kinds spread over every edge rather than filling one corner.
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [spots[i], spots[j]] = [spots[j]!, spots[i]!];
  }
  const free = (p: Point) =>
    (!start || distance(p, start) >= CLEAR.start) &&
    placed.every((q) => distance(p, q) >= CLEAR.placed);
  const order = [...kit].sort(
    (a, b) =>
      ['large', 'medium', 'small'].indexOf(a.size) - ['large', 'medium', 'small'].indexOf(b.size),
  );
  const largeRoom = Math.max(1, Math.floor(room * LARGE_SHARE));
  const added: Spawn[] = [];
  const mine: Point[] = [];
  let large = 0;
  for (let turn = 0; added.length < room && turn < room * 4; turn++) {
    const thing = order[turn % order.length]!;
    if (thing.size === 'large' && large >= largeRoom) continue;
    const gap = Math.max(CLEAR.decoration, SCENERY_SIZES[thing.size].pixels * 0.9);
    const spot = spots.find((p) => free(p) && mine.every((q) => distance(p, q) >= gap));
    if (!spot) continue;
    spots.splice(spots.indexOf(spot), 1);
    mine.push(spot);
    if (thing.size === 'large') large++;
    added.push({
      place: 'at',
      entity: thing.entity,
      x: Math.round(spot.x),
      y: Math.round(spot.y),
    });
  }
  return added.length ? { ...scene, spawns: [...scene.spawns, ...added] } : scene;
}

/**
 * The game's 3D walk-around worlds dressed from its place (see the top of this file). Other
 * games, and games with nothing the library can draw for their place, are left as they are.
 */
export function withSetDressing(
  manifest: GameManifest,
  design?: GameDesign,
  library?: ModelLibrary,
  tune: DressingTune = NO_TUNE,
): GameManifest {
  if (!dressesWalkAround(manifest)) return manifest;
  const { manifest: withKit, kit } = placeKit(manifest, design, library, tune.extra);
  if (kit.length === 0) return manifest;
  const random = seeded(`${manifest.title ?? ''}|${kit.map((k) => k.entity).join(',')}`);
  return {
    ...withKit,
    scenes: withKit.scenes.map((scene) =>
      dressable(scene) ? dressScene(withKit, scene, kit, random, tune.density) : scene,
    ),
  };
}

/** Whether the set dresser dresses this game's walk-around worlds. */
function dressesWalkAround(manifest: GameManifest): boolean {
  return (
    manifest.display?.view === '3d' &&
    !manifest.display.theme &&
    walksAround(manifest) &&
    manifest.scenes.some(dressable)
  );
}

/**
 * How the looks attempt asks the dresser to change a world (looks step 2e): `density` scales
 * how many decorations each scene gets (1 is the usual), `extra` names more scenery things
 * (words the model library has, from the looks judge's notes).
 */
export interface DressingTune {
  density: number;
  extra: string[];
}
const NO_TUNE: DressingTune = { density: 1, extra: [] };

/** Notes that say a world is too full: fewer decorations. */
const TOO_FULL = /crowd|clutter|too many|too much|busy|messy|overlap|hides?\b|hidden|in the way/i;
/** The most scenery kinds the judge's notes add. */
const MAX_EXTRA = 3;
/** Where a looks note's ask ends and its reason or contrast begins. */
const REASON = /\b(?:so|instead of|rather than)\b|,\s*not\b/i;

/**
 * The dresser's answer to a looks verdict below the bar, in plain code: fewer decorations when
 * the notes say the world is too full, otherwise more (bare, empty, plain are the usual notes),
 * plus the scenery things the notes name that the library has a model of. Undefined when the
 * dresser can't dress this game (then the coder gets the looks attempt).
 */
export function tuneFromNotes(
  manifest: GameManifest,
  notes: readonly string[],
  library: ModelLibrary = loadLibrary(),
): DressingTune | undefined {
  const display = manifest.display;
  const sideView = display?.view === '3d' && !display.theme && !walksAround(manifest);
  if (!dressesWalkAround(manifest) && !sideView) return undefined;
  const text = notes.join(' ');
  // Only what a scenery model is (its main word: "fence", not "straight" from fence-straight or
  // "red" from mushroom-red; tags are left out, as "keep", "space" and "frame" are everyday
  // words too), and never the level's own structure (ground, walls, platforms), which notes
  // name when they talk about the floor.
  const scenery = new Set(
    library.packs.flatMap((p) =>
      p.catalog.models
        .filter((m) => m.kinds.includes('terrain') && !m.kinds.includes('hero'))
        .map((m) => mainWordOf(m, p.id))
        .filter((w): w is string => !!w && !GENERIC_TERRAIN_WORDS.has(w) && !COLOR_WORDS.has(w)),
    ),
  );
  const have = new Set(Object.keys(manifest.assets).flatMap(wordsOf));
  // What a note asks for comes before its reason or contrast ("add rocks so a third of the
  // screen isn't blank", "rainbow stripes, not plain tiles"): only that part names things.
  const asked = notes.map((n) => n.split(REASON)[0] ?? '').join(' ');
  const extra = [...new Set(wordsOf(asked))]
    .filter((w) => w.length > 2 && scenery.has(w) && !have.has(w))
    .slice(0, MAX_EXTRA);
  return { density: TOO_FULL.test(text) ? 0.6 : 1.6, extra };
}

/** The most kinds of the place's own things a side-view backdrop shows. */
const BACKDROP_KINDS = 6;
const REF = /^[a-z0-9-]+\/[a-z0-9-]+$/;

/**
 * A 3D side-view game's backdrop made from its place's kit (looks step 2d): the rows of
 * scenery behind the level are the place's own things (cacti and palms in a desert, a barn and
 * hay on a farm) instead of the nearest of the SDK's fixed backdrops. Needs at least two kinds
 * the packs have, one of them not small; otherwise the fixed backdrop stays.
 */
export function withSideScenery(
  manifest: GameManifest,
  design?: GameDesign,
  library: ModelLibrary = loadLibrary(),
  tune: DressingTune = NO_TUNE,
): GameManifest {
  const display = manifest.display;
  if (display?.view !== '3d' || display.theme || display.scenery || walksAround(manifest))
    return manifest;
  const { manifest: withKit, kit } = placeKit(manifest, design, library, tune.extra);
  const picks = pickModels(withKit, library);
  const seen = new Set<string>();
  const scenery = kit
    .flatMap((k) => {
      const ref = picks[withKit.entities[k.entity]?.asset ?? ''];
      if (!ref || !REF.test(ref) || ref.startsWith(`${MADE_PACK}/`) || seen.has(ref)) return [];
      seen.add(ref);
      return [{ model: ref, size: k.size }];
    })
    .slice(0, BACKDROP_KINDS);
  if (scenery.length < 2 || scenery.every((s) => s.size === 'small')) return manifest;
  return { ...manifest, display: { ...display, scenery } };
}
