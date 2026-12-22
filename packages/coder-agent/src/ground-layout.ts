/**
 * A game laid out on its world's land (TASKS 12, step 3). When a made world has a model of its
 * land (a diorama drawn from the kid's picture), a 3D walk-around game is played on it:
 *
 * - each scene becomes the land's shape (sized to the model's footprint) with a shaped ground
 *   read from the model (`bakeGround`), drawn by the model itself (`LAND_SLOT`);
 * - the hero starts on the land it can walk (the largest dry area reachable without too-steep
 *   slopes), in its most open part, toward the front;
 * - water and paths are read from the land model's colors (`landSurface`): nothing is placed in
 *   the water, and the world's scenery keeps off water and paths;
 * - everything placed keeps its arrangement but moves onto that land, spread out, with dangers
 *   and things to collect a little away from the start, and companions next to the hero;
 * - decorations the coder added are left out: the land model already shows the world's scenery;
 * - the world's own kinds of thing (made in the picture's style, `makeWorldThings`) are spread
 *   over the land as decorations, a few of each, away from the start and the pieces and never in
 *   front of the hero's start (the camera looks from behind it); in an expansive or endless world
 *   the first few of each stand on the land in clusters near its edges, the rest out on the hills.
 *
 * Plain code, run on the coder's manifest before the game is written, so QA's scenarios and
 * checks see the game as kids get it. Scenes with a tile map or generated levels keep their
 * own layout (a maze or a course needs its own floor).
 */
import {
  ENDLESS_SIZE,
  type GameManifest,
  type Ground,
  type Scene,
  type Spawn,
} from '@sparkplay/spec';
import {
  aroundPoint,
  DEFAULT_MAX_SLOPE,
  REGIONS,
  gridPoint,
  insideScenery,
  landArea,
  landHeight,
  type SceneSize,
} from '@sparkplay/sdk/headless';
import { bakeLand, landTriangles } from './ground-bake.js';
import { landSurface, type LandSurface } from './land-surface.js';
import { walksAround } from './themes.js';
import { loadLibrary, wordsOf, type ModelLibrary } from './models.js';
import { packsFit } from './world-look.js';

/** The model packs, read once (empty where there are none, as in some tests). */
let packs: ModelLibrary | undefined;
function packModels(): ModelLibrary {
  try {
    packs ??= loadLibrary();
  } catch {
    packs = { packs: [] };
  }
  return packs;
}

/** The asset slot that draws a world's land model. */
export const LAND_SLOT = 'world-land';
/** The land model's path in a written game's public folder. */
export const LAND_FILE = 'models/land/land.glb';
/**
 * How wide a world's land is (world pixels): about 50 heroes across. It was 25, and the first
 * adult test walked round the whole world in a couple of seconds (2026-11-25).
 */
export const LAND_WIDTH = 3200;
/** Grid points across the land's heights (about one every 33 px, as before at half the size). */
export const LAND_COLUMNS = 96;
/** An expansive world is this many lands across: the land in the middle, ground all around. */
export const EXPANSE = 4;
/**
 * Grid points across the ground around the land (one every 200 px across a 12,800 px world):
 * smooth hills need no more, and the game carries the grid (128 went over QA's size limit).
 */
export const AROUND_COLUMNS = 64;
/** The game's pieces spread this far past the land's edge (world pixels): a big play area. */
export const PLAY_REACH = 2400;
/** On endless ground the game is laid out no further than this from the land (world pixels). */
const ENDLESS_LAYOUT_REACH = 6000;
/** Nothing is placed this close to the world's edge, where its border hills climb. */
const BORDER_CLEAR = 1300;

/** A land model read once per build: its scene size and its ground. */
export interface PreparedLand {
  /** The land model (GLB) on disk. */
  file: string;
  /** The scene: the land alone, or an expansive world around it. */
  size: SceneSize;
  ground: Ground;
  /** Water and paths on the land, point by point like `ground.heights` (none: all ground). */
  surface?: LandSurface;
}

/** Reads a land model: a scene of its footprint's shape and the ground on it. */
export async function prepareLand(
  file: string,
  /** The world around the land: endless ground (default), a big bounded one, or the land alone. */
  options: { world?: 'endless' | 'expanse' | 'land' } = {},
): Promise<PreparedLand> {
  const { vertices } = await landTriangles(file);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < vertices.length; i += 3) {
    minX = Math.min(minX, vertices[i]!);
    maxX = Math.max(maxX, vertices[i]!);
    minZ = Math.min(minZ, vertices[i + 2]!);
    maxZ = Math.max(maxZ, vertices[i + 2]!);
  }
  const depth = (maxZ - minZ) / Math.max(1e-6, maxX - minX);
  const size = {
    width: LAND_WIDTH,
    height: Math.round(Math.min(LAND_WIDTH * 1.5, Math.max(LAND_WIDTH / 2, LAND_WIDTH * depth))),
  };
  const { ground, colors } = await bakeLand(file, size, LAND_SLOT, LAND_COLUMNS);
  const surface = landSurface(colors, ground.heights);
  const world = options.world ?? 'endless';
  return {
    file,
    surface,
    ...(world === 'land'
      ? { size, ground }
      : world === 'expanse'
        ? expanse(ground, size)
        : endlessWorld(ground, size)),
  };
}

/**
 * An endless world around a land (Matt: "almost never ending"): the land in the middle of a scene
 * ENDLESS_SIZE across (about half an hour's walk to any edge) on endless ground, gentle hills
 * made from a seed wherever the hero goes (`ground.endless`; nothing stored). The seed comes from
 * the land, so the same land always gets the same hills.
 */
export function endlessWorld(
  land: Ground,
  landSize: SceneSize,
): { size: SceneSize; ground: Ground } {
  const size = { width: ENDLESS_SIZE, height: ENDLESS_SIZE };
  const area = {
    x: Math.round((size.width - landSize.width) / 2),
    y: Math.round((size.height - landSize.height) / 2),
    width: landSize.width,
    height: landSize.height,
  };
  let seed = 7;
  for (const h of land.heights.data) seed = (seed * 31 + Math.round(h)) % 2_147_483_647;
  return { size, ground: { ...land, area, endless: { seed: Math.abs(seed) } } };
}

/**
 * An expansive world around a land (Matt: "really expansive, almost never ending"): a scene
 * `EXPANSE` lands across with the land in the middle, and gentle ground all around it: rolling
 * hills, rising to meet the land's edge (so the hero walks off the land anywhere it isn't a
 * cliff too tall to climb down) and climbing at the world's border. Same land, same hills, every
 * time: no randomness.
 */
export function expanse(land: Ground, landSize: SceneSize): { size: SceneSize; ground: Ground } {
  const size = { width: landSize.width * EXPANSE, height: landSize.height * EXPANSE };
  const area = {
    x: (size.width - landSize.width) / 2,
    y: (size.height - landSize.height) / 2,
    width: landSize.width,
    height: landSize.height,
  };
  const withArea: Ground = { ...land, area };
  // The land's rim: its points with land next to no land (or at its edge), and their heights.
  const { columns, rows, data } = land.heights;
  const rim: { x: number; y: number; h: number }[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const h = data[r * columns + c]!;
      if (h < 0) continue;
      const edge =
        c === 0 ||
        r === 0 ||
        c === columns - 1 ||
        r === rows - 1 ||
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dc, dr]) => data[(r + dr!) * columns + (c + dc!)]! < 0);
      if (edge) rim.push({ ...gridPoint(withArea, size, c, r), h });
    }
  const around = { columns: AROUND_COLUMNS, rows: 0, data: [] as number[] };
  around.rows = Math.max(2, Math.min(128, Math.round((AROUND_COLUMNS * size.height) / size.width)));
  const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  for (let r = 0; r < around.rows; r++)
    for (let c = 0; c < around.columns; c++) {
      const p = {
        x: (c * size.width) / (around.columns - 1),
        y: (r * size.height) / (around.rows - 1),
      };
      // Rolling hills: two scales of smooth noise, at most about 150 px high.
      const hills = 90 * hillNoise(p.x / 2200, p.y / 2200) + 60 * hillNoise(p.x / 900, p.y / 900);
      // A gentle apron up to the land's rim: the nearest rim point's height, falling away over a
      // distance that keeps the slope walkable (about 25 degrees at most).
      let apron = 0;
      for (const q of rim) {
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        const reach = Math.max(700, q.h * 2.2);
        if (d < reach) apron = Math.max(apron, q.h * (1 - smooth(d / reach)));
      }
      // The world's border climbs into tall hills, so it ends in hills, not a drop.
      const fromEdge = Math.min(p.x, p.y, size.width - p.x, size.height - p.y);
      const border = (1 - smooth(fromEdge / 1200)) * 900;
      around.data.push(Math.round(Math.min(4000, Math.max(hills, apron) + border)));
    }
  return { size, ground: { ...withArea, around } };
}

/** Smooth value noise in [0, 1] (the same every time). */
function hillNoise(u: number, v: number): number {
  const value = (x: number, y: number) => {
    const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return h - Math.floor(h);
  };
  const x = Math.floor(u);
  const y = Math.floor(v);
  const fx = u - x;
  const fy = v - y;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = value(x, y) * (1 - sx) + value(x + 1, y) * sx;
  const bottom = value(x, y + 1) * (1 - sx) + value(x + 1, y + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

/**
 * Places on the ground around the land for the game's pieces and scenery: within `PLAY_REACH`
 * of the land, away from the world's climbing border, where the land itself has none.
 */
function aroundPlaces(land: PreparedLand, reach = PLAY_REACH): Point[] {
  const area = landArea(land.ground, land.size);
  if (land.ground.endless) {
    // Endless ground has no grid: places every 200 px out to the reach (never beyond a few
    // screens: the world goes on, but the game is laid out near the land).
    const out = Math.min(reach, ENDLESS_LAYOUT_REACH);
    const places: Point[] = [];
    for (let y = area.y - out; y <= area.y + area.height + out; y += 200)
      for (let x = area.x - out; x <= area.x + area.width + out; x += 200) {
        const dx = Math.max(area.x - x, 0, x - (area.x + area.width));
        const dy = Math.max(area.y - y, 0, y - (area.y + area.height));
        if (Math.hypot(dx, dy) > out) continue;
        if (landHeight(land.ground, land.size, x, y) !== null) continue;
        places.push({ x, y });
      }
    return places;
  }
  const around = land.ground.around;
  if (!around) return [];
  const places: Point[] = [];
  for (let r = 0; r < around.rows; r++)
    for (let c = 0; c < around.columns; c++) {
      const p = aroundPoint(around, land.size, c, r);
      const dx = Math.max(area.x - p.x, 0, p.x - (area.x + area.width));
      const dy = Math.max(area.y - p.y, 0, p.y - (area.y + area.height));
      if (Math.hypot(dx, dy) > reach) continue;
      const fromEdge = Math.min(p.x, p.y, land.size.width - p.x, land.size.height - p.y);
      if (fromEdge < BORDER_CLEAR) continue;
      if (landHeight(land.ground, land.size, p.x, p.y) !== null) continue;
      places.push(p);
    }
  return places;
}

interface Point {
  x: number;
  y: number;
}

/**
 * The land the hero can walk: the largest area of dry grid points with land (water left out),
 * joined where the slope between neighbors is gentle enough to walk. Points whose neighbors are
 * all in it are `inner` (safe to place things on: all eight neighbors are walkable too).
 * `open` is how far each of `points` is from the area's edge (world pixels): where it's widest.
 */
export function walkableArea(
  ground: Ground,
  size: SceneSize,
  surface?: LandSurface,
): { points: Point[]; inner: Point[]; open: number[] } {
  const { columns, rows, data } = ground.heights;
  const step = Math.min(size.width / (columns - 1), size.height / (rows - 1));
  const climb = Math.tan(((ground.maxSlope ?? DEFAULT_MAX_SLOPE) * Math.PI) / 180) * step * 0.9;
  const wet = (i: number) => surface?.kinds[i] === 'water';
  const at = (c: number, r: number) => (wet(r * columns + c) ? -1 : data[r * columns + c]!);
  const seen = new Int32Array(columns * rows).fill(-1);
  const groups: number[][] = [];
  for (let start = 0; start < data.length; start++) {
    if (data[start]! < 0 || wet(start) || seen[start] !== -1) continue;
    const group: number[] = [];
    const queue = [start];
    seen[start] = groups.length;
    while (queue.length) {
      const i = queue.pop()!;
      group.push(i);
      const c = i % columns;
      const r = Math.floor(i / columns);
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= columns || nr >= rows) continue;
        const j = nr * columns + nc;
        if (seen[j] !== -1 || at(nc, nr) < 0 || Math.abs(at(nc, nr) - at(c, r)) > climb) continue;
        seen[j] = groups.length;
        queue.push(j);
      }
    }
    groups.push(group);
  }
  const biggest = groups.reduce<number[]>((a, b) => (b.length > a.length ? b : a), []);
  const id = biggest.length ? seen[biggest[0]!]! : -2;
  const inGroup = (c: number, r: number) =>
    c >= 0 && r >= 0 && c < columns && r < rows && seen[r * columns + c] === id;
  const points: Point[] = [];
  const inner: Point[] = [];
  const rim: Point[] = [];
  for (const i of biggest) {
    const c = i % columns;
    const r = Math.floor(i / columns);
    const p = gridPoint(ground, size, c, r);
    points.push(p);
    let all = true;
    for (let dr = -1; dr <= 1 && all; dr++)
      for (let dc = -1; dc <= 1 && all; dc++) all = inGroup(c + dc, r + dr);
    if (all) inner.push(p);
    else rim.push(p);
  }
  const open = points.map((p) => Math.min(...rim.map((q) => distance(p, q))));
  return { points, inner: inner.length ? inner : points, open };
}

/**
 * Where the hero starts on its walkable land: in the most open part of it (at least half as far
 * from the edge as its widest point, so not on a narrow ledge, a bridge or by a cliff), toward
 * the front (the bottom: the camera looks from behind the hero across the land), toward the
 * middle.
 */
export function startOnLand(walk: ReturnType<typeof walkableArea>): Point | undefined {
  const { points, inner, open } = walk;
  if (points.length === 0) return undefined;
  const widest = Math.max(...open);
  const innerSet = new Set(inner);
  const roomy = points.filter((p, i) => open[i]! >= widest * 0.5 && innerSet.has(p));
  const choices = roomy.length ? roomy : inner;
  const frontY = Math.max(...choices.map((p) => p.y));
  const ys = [...new Set(choices.map((p) => p.y))].sort((a, b) => b - a);
  // The front row and the one behind it (a row is one grid step).
  const front = choices.filter((p) => p.y >= (ys[1] ?? frontY));
  const middle = choices.reduce((sum, p) => sum + p.x, 0) / choices.length;
  return front.reduce((best, p) => (Math.abs(p.x - middle) < Math.abs(best.x - middle) ? p : best));
}

/** The land's water and path points (world pixels), which scenery keeps away from. */
function wetAndPaths(land: PreparedLand): Point[] {
  const surface = land.surface;
  if (!surface) return [];
  const out: Point[] = [];
  surface.kinds.forEach((kind, i) => {
    if (kind !== 'water' && kind !== 'path') return;
    out.push(
      gridPoint(land.ground, land.size, i % surface.columns, Math.floor(i / surface.columns)),
    );
  });
  return out;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Where a placed thing stays clear of the start (world pixels), by what it is. */
function clearOfStart(manifest: GameManifest, entity: string): number {
  const behaviors = manifest.entities[entity]?.behaviors.map((b) => b.type) ?? [];
  if (behaviors.some((b) => b === 'hazard' || b === 'chase' || b === 'patrol')) return 260;
  if (behaviors.includes('collectible') || behaviors.includes('power-up')) return 120;
  return 80;
}

/** A thing drawn for the look only: a terrain slot with no behaviors (a decoration). */
function isDecoration(manifest: GameManifest, entity: string): boolean {
  const template = manifest.entities[entity];
  const kind = template?.asset !== undefined ? manifest.assets[template.asset]?.kind : undefined;
  return kind === 'terrain' && (template?.behaviors.length ?? 0) === 0;
}

/**
 * The coder's own ground on a land game: terrain that only blocks or is drawn (a pond, a rock, a
 * house, walls). The land model is the ground, its water and its scenery, so these leave the
 * layout: drawn without a model they were plain boxes and flat panels (2026-11-25 judges).
 */
function isOwnGround(manifest: GameManifest, entity: string): boolean {
  const template = manifest.entities[entity];
  const kind = template?.asset !== undefined ? manifest.assets[template.asset]?.kind : undefined;
  return kind === 'terrain' && (template?.behaviors ?? []).every((b) => b.type === 'solid');
}

/** Words for water and ground the land itself shows: never scattered as a thing. */
const LAND_WORDS = new Set([
  'water',
  'pond',
  'pool',
  'lake',
  'river',
  'stream',
  'sea',
  'ocean',
  'oasis',
  'puddle',
  'ground',
  'floor',
  'grass',
  'sand',
  'path',
  'road',
  'wall',
  'fence-wall',
  'edge',
  'border',
  'platform',
  'block',
  'tile',
  'hill',
  'cliff',
]);

/**
 * Water or ground the coder drew as a piece (a pond that hurts, a sandy path): the land model
 * already shows the world's water and paths, so the piece would be a flat panel over it (the
 * 2026-11-25 judges' blue panel in the pool). Only terrain that just blocks or hurts.
 */
function isLandsOwn(manifest: GameManifest, entity: string): boolean {
  const template = manifest.entities[entity];
  const kind = template?.asset !== undefined ? manifest.assets[template.asset]?.kind : undefined;
  return (
    entity !== manifest.player &&
    kind === 'terrain' &&
    template!.behaviors.every((b) => b.type === 'solid' || b.type === 'hazard') &&
    [entity, template!.asset!].some((name) => wordsOf(name).some((w) => LAND_WORDS.has(w)))
  );
}

/** A companion that goes with the hero (a pet): no behaviors but `follow`, not terrain. */
function isCompanion(manifest: GameManifest, entity: string): boolean {
  const template = manifest.entities[entity];
  return (
    entity !== manifest.player &&
    template !== undefined &&
    template.behaviors.every((b) => b.type === 'follow') &&
    !isDecoration(manifest, entity)
  );
}

/** How many decorations the world's things add to a scene at most, and of each kind. */
export const SCENERY_COPIES = 60;
/** A kind of thing spread over the land: its name (the slot) and how big it is. */
export interface SceneryThing {
  name: string;
  size?: 'small' | 'medium' | 'large';
  /** Only on the ground around the land (an expansive world), never on the land itself. */
  outsideOnly?: boolean;
  /** Drawn by a model-pack model (a few hundred triangles), not a made one: many more fit. */
  light?: boolean;
}
/** About how many triangles one model-pack model costs (Kenney's kits are low-poly). */
export const PACK_TRIANGLES = 600;
/**
 * Each size's drawn size (world pixels; the hero is 64) and copies: a few landmarks, more bushes
 * and trees, many little things. A kind with no size counts as medium.
 */
export const SCENERY_SIZES = {
  small: { pixels: 40, copies: 2, triangles: 1000 },
  medium: { pixels: 100, copies: 2, triangles: 2500 },
  large: { pixels: 190, copies: 1, triangles: 5000 },
} as const;
/**
 * All the scenery on a land, in triangles (each kind's model is made to its size's budget,
 * `THING_TRIANGLES`): the desert world passed QA's speed check with this, with a margin (70,000 was at the limit, 60 copies far over)
 * (benchmark/results/art-family-2026-11-25/), and failed with 60 copies.
 */
export const SCENERY_TRIANGLES = 55_000;
/** In an expansive world each kind of scenery gets this many times its copies, spread wide. */
export const EXPANSE_COPIES = 4;
/** How far apart one kind of scattered scenery stands, by size (world pixels; pack models). */
export const SCATTER_SPACING = { small: 700, medium: 1100, large: 2600 } as const;
/** Made models are heavier than pack models: spread further apart. */
const MADE_SPACING = 1.6;
/** On endless ground big things are landmarks: a group of this many... */
const LANDMARK_GROUP = 3;
/** ...about this far apart (world pixels). */
const LANDMARK_SPACING = 5200;
/** Scenery stays this far from the start (world pixels). */
const SCENERY_CLEAR = 200;
/** On an expansive world's land stand this many of each kind of thing, the rest around it... */
export const LAND_COPIES = 3;
/** ...in clusters, the first one this far from the start at least, so the hero sees it... */
const FIRST_CLUSTER = 450;
/** ...of about this many... */
const CLUSTER_SIZE = 4;
/** ...at most this many clusters... */
const MOST_CLUSTERS = 6;
/** ...this close to the land's edge (world pixels), leaving its middle open to play in. */
export const CLUSTER_EDGE = 500;
/** Things in a cluster stand within this of its middle (world pixels). */
const CLUSTER_REACH = 400;

/** A slot id for a world's thing ("lollipop tree" -> "lollipop-tree"), clear of the game's own. */
function sceneryId(manifest: GameManifest, name: string, taken: Set<string>): string | undefined {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+|-+$/g, '')
    .slice(0, 32);
  if (!base) return undefined;
  for (let n = 1; n < 10; n++) {
    const id = n === 1 ? base : `${base}-${n}`;
    if (!taken.has(id) && !(id in manifest.assets) && !(id in manifest.entities)) {
      taken.add(id);
      return id;
    }
  }
  return undefined;
}

/** One scene laid out on the land, with the world's scenery (slot ids) spread over it. */
function sceneOnLand(
  manifest: GameManifest,
  scene: Scene,
  land: PreparedLand,
  scenery: readonly {
    id: string;
    size: keyof typeof SCENERY_SIZES;
    /** Only on the ground around the land (the coder's decorations: the land shows its own). */
    outsideOnly?: boolean;
    /** A model-pack model: costs `PACK_TRIANGLES`. */
    light?: boolean;
  }[],
  /** The ground with its scattered scenery: nothing is placed inside a solid piece of it. */
  scattered?: Ground,
): Scene {
  const was = scene.size ?? {
    width: manifest.display?.width ?? 720,
    height: manifest.display?.height ?? 1280,
  };
  const walk = walkableArea(land.ground, land.size, land.surface);
  const { points, inner } = walk;
  if (points.length === 0) return scene;
  const bounds = (list: readonly Point[]) => ({
    minX: Math.min(...list.map((p) => p.x)),
    maxX: Math.max(...list.map((p) => p.x)),
    minY: Math.min(...list.map((p) => p.y)),
    maxY: Math.max(...list.map((p) => p.y)),
  });
  // The start: the most open part of the walkable land, toward the front and the middle.
  const start = startOnLand(walk) ?? inner[0]!;
  // Water and paths: the world's scenery keeps off them.
  const keepOff = wetAndPaths(land);
  const gridStep = (land.ground.area?.width ?? land.size.width) / (land.ground.heights.columns - 1);
  /** The places at least `room` from any water or path, worked out once per size. */
  const dryPlaces = new Map<number, Set<Point>>();
  const offWaterAndPaths = (p: Point, room: number) => {
    let ok = dryPlaces.get(room);
    if (!ok) {
      ok = new Set(places.filter((q) => keepOff.every((w) => distance(q, w) >= room)));
      dryPlaces.set(room, ok);
    }
    return ok.has(p);
  };
  // In an expansive world the game spreads over the ground around the land too.
  const outside = aroundPlaces(land);
  const spread = [...inner, ...outside];
  const box = bounds(spread);
  const used: Point[] = [start];
  // Scattered scenery keeps clear of the hero's start (where the game spawns it).
  const heroAt = { x: Math.round(start.x), y: Math.round(start.y) };
  /** Out of reach: inside a solid piece of scenery (a house's post, a tree's trunk). */
  const stuck = (p: Point, entity: string) => {
    if (!scattered) return false;
    const size = manifest.entities[entity]?.size ?? { width: 64, height: 64 };
    // Half its box in 3D (characters' boxes are up to 1.5 times bigger: sdk drawn-size.ts).
    const margin = (Math.max(size.width, size.height) * 1.5) / 2;
    return insideScenery(scattered, land.size, heroAt, p.x, p.y, margin);
  };
  const free = (p: Point, clear: number, entity: string) =>
    distance(p, start) >= clear && used.every((u) => distance(p, u) >= 56) && !stuck(p, entity);
  const nearestFree = (want: Point, clear: number, entity: string): Point => {
    const sorted = [...spread].sort((a, b) => distance(a, want) - distance(b, want));
    return (
      sorted.find((p) => free(p, clear, entity)) ??
      sorted.find((p) => free(p, 0, entity)) ??
      sorted[0]!
    );
  };
  // Where a point of the old layout falls on the land, keeping the arrangement.
  const mapped = (x: number, y: number): Point => ({
    x: box.minX + (x / was.width) * (box.maxX - box.minX),
    y: box.minY + (y / was.height) * (box.maxY - box.minY),
  });
  const spawns: Spawn[] = [];
  const companions: string[] = [];
  for (const spawn of scene.spawns) {
    if (isOwnGround(manifest, spawn.entity) || isLandsOwn(manifest, spawn.entity)) continue;
    if (spawn.entity === manifest.player) {
      spawns.push({
        place: 'at',
        entity: spawn.entity,
        x: Math.round(start.x),
        y: Math.round(start.y),
      });
      continue;
    }
    if (isCompanion(manifest, spawn.entity)) {
      companions.push(spawn.entity);
      continue;
    }
    const clear = clearOfStart(manifest, spawn.entity);
    const count = spawn.place === 'at' ? 1 : spawn.count;
    for (let i = 0; i < count; i++) {
      // Scattered things spread over the land, each as far from the rest as it can be.
      const want =
        spawn.place === 'at'
          ? mapped(spawn.x, spawn.y)
          : spread.reduce((best, p) => {
              const gap = (q: Point) =>
                distance(q, start) < clear ? -1 : Math.min(...used.map((u) => distance(q, u)));
              return gap(p) > gap(best) ? p : best;
            }, spread[0]!);
      const p = nearestFree(want, clear, spawn.entity);
      used.push(p);
      spawns.push({ place: 'at', entity: spawn.entity, x: Math.round(p.x), y: Math.round(p.y) });
    }
  }
  for (const entity of companions) {
    const p = nearestFree({ x: start.x + 70, y: start.y }, 0, entity);
    used.push(p);
    spawns.push({ place: 'at', entity, x: Math.round(p.x), y: Math.round(p.y) });
  }
  // The world's scenery: bigger things first (they need the room), then the rest, kinds taken in
  // turn; each copy where it's farthest from everything, behind the start (smaller y), on
  // walkable land (not its very edge), at least its own size away from its neighbours.
  const more = outside.length > 0 ? EXPANSE_COPIES : 1;
  const room = Math.min(SCENERY_COPIES * more, 190 - spawns.length);
  // Scenery spreads over the whole world around the land (out of its climbing border).
  const wideOutside = aroundPlaces(land, Infinity);
  const outsideSet = new Set(wideOutside);
  // On the land, behind the start (the camera looks from behind the hero); all around it in an
  // expansive world, where there is room for more of each.
  const places = [
    ...inner.filter((p) => p.y < start.y - 40 && distance(p, start) >= SCENERY_CLEAR),
    ...wideOutside.filter((p) => distance(p, start) >= SCENERY_CLEAR),
  ];

  // Landmarks (large things) are left to the land model, which already shows the picture's: made
  // again and stood on the open ground the camera follows the hero over, they filled the view
  // (benchmark/results/art-family-2026-11-25/).
  // Out on the ground around the land, though, a few big things far off (a house, a tower) are
  // what make the world feel big.
  const order = (['large', 'medium', 'small'] as const).flatMap((size) =>
    scenery.filter((k) => k.size === size && (size !== 'large' || k.outsideOnly)),
  );
  const copiesOf = (size: keyof typeof SCENERY_SIZES) => SCENERY_SIZES[size].copies * more;
  const most = Math.max(0, ...order.map((k) => copiesOf(k.size)));
  // In an expansive world the farthest place from everything is nearly always out on the hills,
  // which left the land itself bare: the first copies of each kind stand on the land, in
  // clusters near its edges.
  const edge = outside.length
    ? places.filter(
        (p) => !outsideSet.has(p) && outside.some((q) => distance(p, q) <= CLUSTER_EDGE),
      )
    : [];
  const landCopies = order.reduce((sum, k) => sum + (k.outsideOnly ? 0 : LAND_COPIES), 0);
  const clusters: Point[] = [];
  const roomy = edge.filter((p) => offWaterAndPaths(p, SCENERY_SIZES.medium.pixels / 2 + gridStep));
  while (clusters.length < Math.min(MOST_CLUSTERS, Math.ceil(landCopies / CLUSTER_SIZE))) {
    if (!clusters.length) {
      // The first where the hero can see it from the start (`places` are all ahead of it).
      const seen = roomy.filter((p) => distance(p, start) >= FIRST_CLUSTER);
      if (!seen.length) break;
      clusters.push(seen.reduce((a, b) => (distance(b, start) < distance(a, start) ? b : a)));
      continue;
    }
    // Each other cluster where it's farthest from the game's pieces and the other clusters.
    let best: Point | undefined;
    let bestGap = CLUSTER_REACH / 2;
    for (const p of roomy) {
      const gap = Math.min(...[...used, ...clusters].map((u) => distance(p, u)));
      if (gap > bestGap) {
        best = p;
        bestGap = gap;
      }
    }
    if (!best) break;
    clusters.push(best);
  }
  /** The free place for a thing nearest a cluster's middle, if the cluster has room for it. */
  const inCluster = (middle: Point, apart: number, clearing: number): Point | undefined => {
    let best: Point | undefined;
    let bestAway = CLUSTER_REACH;
    for (const p of edge) {
      const away = distance(p, middle);
      if (away >= bestAway || !offWaterAndPaths(p, clearing)) continue;
      if (used.some((u) => distance(p, u) < apart)) continue;
      best = p;
      bestAway = away;
    }
    return best;
  };
  let added = 0;
  let spent = 0;
  let clustered = 0;
  for (let copy = 0; copy < most; copy++)
    for (const { id, size, outsideOnly, light } of order) {
      const cost = light ? PACK_TRIANGLES : SCENERY_SIZES[size].triangles;
      if (copy >= copiesOf(size) || added >= room) continue;
      if (spent + cost > SCENERY_TRIANGLES) continue;
      const needs = Math.max(56, SCENERY_SIZES[size].pixels * 0.75);
      // Clear of water and paths by about half its size and a grid step (one point of water
      // is all a narrow stream shows on the grid).
      const clearing = SCENERY_SIZES[size].pixels / 2 + gridStep;
      let best: Point | undefined;
      let bestGap = needs;
      if (clusters.length && !outsideOnly && copy < LAND_COPIES) {
        const middle = clusters[(clustered + copy) % clusters.length]!;
        best = inCluster(middle, Math.max(72, SCENERY_SIZES[size].pixels * 1.1), clearing);
        if (best) clustered++;
      }
      for (const p of best ? [] : places) {
        if (outsideOnly && !outsideSet.has(p)) continue;
        if (!offWaterAndPaths(p, clearing)) continue;
        let gap = Infinity;
        for (const u of used) gap = Math.min(gap, distance(p, u));
        if (gap > bestGap) {
          best = p;
          bestGap = gap;
        }
      }
      if (!best) continue;
      used.push(best);
      added++;
      spent += cost;
      spawns.push({ place: 'at', entity: id, x: Math.round(best.x), y: Math.round(best.y) });
    }
  return {
    ...scene,
    size: land.size,
    camera: scene.camera ?? { follow: manifest.player },
    ground: land.ground,
    spawns,
  };
}

/** How far ahead of the hero more of the thing to collect appears (world pixels). */
export const AHEAD = { min: 350, max: 900 } as const;

/**
 * A spawner that keeps the game's thing to collect (its win's, else its first collectible)
 * appearing ahead of the hero, or undefined if the game has nothing to collect.
 */
function aheadSpawner(
  manifest: GameManifest,
): { id: string; collect: string; entity: GameManifest['entities'][string] } | undefined {
  const win = manifest.rules.win;
  const collect =
    win.type === 'collect'
      ? win.entity
      : Object.keys(manifest.entities).find((id) =>
          manifest.entities[id]!.behaviors.some((b) => b.type === 'collectible'),
        );
  if (!collect || !manifest.entities[collect]) return undefined;
  const id = `more-${collect}`.slice(0, 40);
  if (id in manifest.entities) return undefined;
  return {
    id,
    collect,
    entity: {
      behaviors: [
        {
          type: 'spawner',
          entity: collect,
          every: 3,
          max: 4,
          around: { min: AHEAD.min, max: AHEAD.max },
        },
      ],
    },
  };
}

/**
 * The game on its world's land (3D walk-around games), dressed with the world's things
 * (`scenery`: their names and sizes, each a decoration slot the build gives its made model); other games,
 * and scenes with a tile map or generated level, are unchanged.
 */
/**
 * The areas spawners and waves drop copies into, moved onto the land with the rest of the level
 * (they were written for the coder's small scene: left where they were, a defeat game's enemies
 * appeared a whole world away from the hero and it couldn't be won, 2026-11-26). Each lands on
 * the walkable land, keeping where it was in the old layout.
 */
export function areasOnLand(
  manifest: GameManifest,
  scene: Scene,
  land: PreparedLand,
): GameManifest['entities'] {
  const was = scene.size ?? {
    width: manifest.display?.width ?? 720,
    height: manifest.display?.height ?? 1280,
  };
  const { inner } = walkableArea(land.ground, land.size, land.surface);
  if (inner.length === 0) return manifest.entities;
  const minX = Math.min(...inner.map((p) => p.x));
  const maxX = Math.max(...inner.map((p) => p.x));
  const minY = Math.min(...inner.map((p) => p.y));
  const maxY = Math.max(...inner.map((p) => p.y));
  const sx = (maxX - minX) / was.width;
  const sy = (maxY - minY) / was.height;
  const moveArea = (a: { x: number; y: number; width: number; height: number }) => ({
    x: Math.round(minX + a.x * sx),
    y: Math.round(minY + a.y * sy),
    width: Math.max(1, Math.round(a.width * sx)),
    height: Math.max(1, Math.round(a.height * sy)),
  });
  return Object.fromEntries(
    Object.entries(manifest.entities).map(([id, entity]) => [
      id,
      {
        ...entity,
        behaviors: entity.behaviors.map((b) =>
          (b.type === 'spawner' || b.type === 'waves') && b.area
            ? { ...b, area: moveArea(b.area) }
            : b,
        ),
      },
    ]),
  );
}

export function withGround(
  manifest: GameManifest,
  land: PreparedLand | undefined,
  scenery: readonly (string | SceneryThing)[] = [],
): GameManifest {
  if (!land || manifest.display?.view !== '3d' || !walksAround(manifest)) return manifest;
  const taken = new Set<string>([LAND_SLOT]);
  const expansive = Boolean(land.ground.around ?? land.ground.endless);
  const ids = scenery.flatMap((thing) => {
    const {
      name,
      size = 'medium',
      outsideOnly = false,
      light = false,
    } = typeof thing === 'string' ? { name: thing } : thing;
    const id = sceneryId(manifest, name, taken);
    return id ? [{ id, size, outsideOnly, light }] : [];
  });
  // In an expansive world the coder's own decorations (cactus, rocks, named for the world) are
  // scattered over the ground around the land, so it isn't bare.
  // Only those the model packs have a model for: a stand-in shape scattered everywhere looks
  // broken.
  const library = expansive ? packModels() : undefined;
  const decorations = library
    ? Object.keys(manifest.entities)
        .filter((id) => isOwnGround(manifest, id))
        .filter((id) => !wordsOf(id).some((w) => LAND_WORDS.has(w)))
        .filter((id) => packsFit(library, manifest.entities[id]!.asset ?? id))
        .map((id) => ({ id, size: 'small' as const, outsideOnly: true, light: true }))
    : [];
  // In an expansive world, what goes on the ground around the land is a scattered field the
  // view draws (as many as the world needs, not one entity each).
  const scattered = expansive ? [...ids.filter((k) => k.outsideOnly), ...decorations] : [];
  const onLand = ids.filter((k) => !expansive || !k.outsideOnly);
  // On endless ground the world changes as the hero walks: the packs' kinds take turns across
  // its regions (a patch of cacti, then of rocks), closer together as each covers only part of
  // the world; big kinds are landmarks, a little group of them far apart; the world's made things
  // are everywhere.
  let turn = 0;
  const fields = scattered.slice(0, 24).map((k) => {
    const slot = manifest.entities[k.id]?.asset ?? k.id;
    const size = manifest.entities[k.id]?.size?.height ?? SCENERY_SIZES[k.size].pixels;
    const base = Math.round(SCATTER_SPACING[k.size] * (k.light ? 1 : MADE_SPACING));
    if (!land.ground.endless) return { slot, spacing: base, size };
    if (k.size === 'large')
      return { slot, spacing: LANDMARK_SPACING, size, cluster: LANDMARK_GROUP };
    if (!k.light) return { slot, spacing: base, size };
    return { slot, spacing: Math.round(base * 0.7), size, region: turn++ % REGIONS };
  });
  const ground: Ground = land.ground.endless
    ? { ...land.ground, endless: { ...land.ground.endless, scatter: fields } }
    : land.ground.around
      ? { ...land.ground, around: { ...land.ground.around, scatter: fields } }
      : land.ground;
  // In an expansive world the thing to collect keeps appearing ahead of the hero, so there's
  // always something to go toward however far it wanders.
  const ahead = expansive ? aheadSpawner(manifest) : undefined;
  let changed = false;
  const scenes = manifest.scenes.map((scene) => {
    if (scene.tiles || scene.generate) return scene;
    changed = true;
    const laid = { ...sceneOnLand(manifest, scene, land, onLand, ground), ground };
    if (!ahead || !laid.spawns.some((s) => s.entity === ahead.collect)) return laid;
    const hero = laid.spawns.find((s) => s.entity === manifest.player);
    const at = hero && hero.place === 'at' ? { x: hero.x, y: hero.y } : { x: 0, y: 0 };
    return {
      ...laid,
      spawns: [...laid.spawns, { place: 'at' as const, entity: ahead.id, ...at }],
    };
  });
  if (!changed) return manifest;
  const firstLaid = manifest.scenes.find((sc) => !sc.tiles && !sc.generate);
  const moved = firstLaid ? areasOnLand(manifest, firstLaid, land) : manifest.entities;
  const used = new Set(scenes.flatMap((s) => s.spawns.map((p) => p.entity)));
  const placed = ids.filter(({ id }) => used.has(id));
  // A scattered kind of the world's needs its slot (the build gives it its model).
  const scatterSlots = ids.filter((k) => k.outsideOnly && expansive).map((k) => k.id);
  return {
    ...manifest,
    assets: {
      ...manifest.assets,
      [LAND_SLOT]: { kind: 'terrain' },
      ...Object.fromEntries(
        [...placed.map(({ id }) => id), ...scatterSlots].map((id) => [
          id,
          { kind: 'terrain' as const },
        ]),
      ),
    },
    entities: {
      ...moved,
      ...(ahead && { [ahead.id]: ahead.entity }),
      ...Object.fromEntries(
        placed.map(({ id, size }) => {
          const pixels = SCENERY_SIZES[size].pixels;
          return [id, { asset: id, size: { width: pixels, height: pixels }, behaviors: [] }];
        }),
      ),
    },
    scenes,
  };
}
