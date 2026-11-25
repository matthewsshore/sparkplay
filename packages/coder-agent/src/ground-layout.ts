/**
 * A game laid out on its world's land (TASKS 12, step 3). When a made world has a model of its
 * land (a diorama drawn from the kid's picture), a 3D walk-around game is played on it:
 *
 * - each scene becomes the land's shape (sized to the model's footprint) with a shaped ground
 *   read from the model (`bakeGround`), drawn by the model itself (`LAND_SLOT`);
 * - the hero starts at the front middle of the land it can walk (the largest area reachable
 *   without too-steep slopes);
 * - everything placed keeps its arrangement but moves onto that land, spread out, with dangers
 *   and things to collect a little away from the start, and companions next to the hero;
 * - decorations the coder added are left out: the land model already shows the world's scenery;
 * - the world's own kinds of thing (made in the picture's style, `makeWorldThings`) are spread
 *   over the land as decorations, a few of each, away from the start and the pieces and never in
 *   front of the hero's start (the camera looks from behind it).
 *
 * Plain code, run on the coder's manifest before the game is written, so QA's scenarios and
 * checks see the game as kids get it. Scenes with a tile map or generated levels keep their
 * own layout (a maze or a course needs its own floor).
 */
import type { GameManifest, Ground, Scene, Spawn } from '@sparkplay/spec';
import { DEFAULT_MAX_SLOPE, gridPoint, type SceneSize } from '@sparkplay/sdk/headless';
import { bakeGround, landTriangles } from './ground-bake.js';
import { walksAround } from './themes.js';

/** The asset slot that draws a world's land model. */
export const LAND_SLOT = 'world-land';
/** The land model's path in a written game's public folder. */
export const LAND_FILE = 'models/land/land.glb';
/** How wide a scene on a land model is (world pixels): about 25 heroes across. */
export const LAND_WIDTH = 1600;

/** A land model read once per build: its scene size and its ground. */
export interface PreparedLand {
  /** The land model (GLB) on disk. */
  file: string;
  size: SceneSize;
  ground: Ground;
}

/** Reads a land model: a scene of its footprint's shape and the ground on it. */
export async function prepareLand(file: string): Promise<PreparedLand> {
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
    height: Math.round(Math.min(2400, Math.max(800, LAND_WIDTH * depth))),
  };
  return { file, size, ground: await bakeGround(file, size, LAND_SLOT) };
}

interface Point {
  x: number;
  y: number;
}

/**
 * The land the hero can walk: the largest area of grid points with land, joined where the
 * slope between neighbors is gentle enough to walk. Points whose neighbors are all in it
 * are `inner` (safe to place things on: all eight neighbors are walkable too).
 */
export function walkableArea(ground: Ground, size: SceneSize): { points: Point[]; inner: Point[] } {
  const { columns, rows, data } = ground.heights;
  const step = Math.min(size.width / (columns - 1), size.height / (rows - 1));
  const climb = Math.tan(((ground.maxSlope ?? DEFAULT_MAX_SLOPE) * Math.PI) / 180) * step * 0.9;
  const at = (c: number, r: number) => data[r * columns + c]!;
  const seen = new Int32Array(columns * rows).fill(-1);
  const groups: number[][] = [];
  for (let start = 0; start < data.length; start++) {
    if (data[start]! < 0 || seen[start] !== -1) continue;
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
  for (const i of biggest) {
    const c = i % columns;
    const r = Math.floor(i / columns);
    const p = gridPoint(ground, size, c, r);
    points.push(p);
    let all = true;
    for (let dr = -1; dr <= 1 && all; dr++)
      for (let dc = -1; dc <= 1 && all; dc++) all = inGroup(c + dc, r + dr);
    if (all) inner.push(p);
  }
  return { points, inner: inner.length ? inner : points };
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

/** A companion that goes with the hero (a pet): no behaviors, not terrain. */
function isCompanion(manifest: GameManifest, entity: string): boolean {
  const template = manifest.entities[entity];
  return (
    entity !== manifest.player &&
    (template?.behaviors.length ?? 1) === 0 &&
    !isDecoration(manifest, entity)
  );
}

/** How many decorations the world's things add to a scene at most, and of each kind. */
export const SCENERY_COPIES = 60;
/** A kind of thing spread over the land: its name (the slot) and how big it is. */
export interface SceneryThing {
  name: string;
  size?: 'small' | 'medium' | 'large';
}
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
/** Scenery stays this far from the start (world pixels). */
const SCENERY_CLEAR = 200;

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
  scenery: readonly { id: string; size: keyof typeof SCENERY_SIZES }[],
): Scene {
  const was = scene.size ?? {
    width: manifest.display?.width ?? 720,
    height: manifest.display?.height ?? 1280,
  };
  const { points, inner } = walkableArea(land.ground, land.size);
  if (points.length === 0) return scene;
  const xs = inner.map((p) => p.x);
  const ys = inner.map((p) => p.y);
  const box = {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
  // The start: the front (bottom) of the walkable land, toward the middle.
  const middle = (box.minX + box.maxX) / 2;
  const front = inner
    .filter((p) => Math.abs(p.x - middle) <= (box.maxX - box.minX) * 0.2)
    .sort((a, b) => b.y - a.y);
  const start = front[Math.min(front.length - 1, 1)] ?? inner[0]!;
  const used: Point[] = [start];
  const free = (p: Point, clear: number) =>
    distance(p, start) >= clear && used.every((u) => distance(p, u) >= 56);
  const nearestFree = (want: Point, clear: number): Point => {
    const sorted = [...inner].sort((a, b) => distance(a, want) - distance(b, want));
    return sorted.find((p) => free(p, clear)) ?? sorted.find((p) => free(p, 0)) ?? sorted[0]!;
  };
  // Where a point of the old layout falls on the land, keeping the arrangement.
  const mapped = (x: number, y: number): Point => ({
    x: box.minX + (x / was.width) * (box.maxX - box.minX),
    y: box.minY + (y / was.height) * (box.maxY - box.minY),
  });
  const spawns: Spawn[] = [];
  const companions: string[] = [];
  for (const spawn of scene.spawns) {
    if (isDecoration(manifest, spawn.entity)) continue;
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
          : inner.reduce((best, p) => {
              const gap = (q: Point) =>
                distance(q, start) < clear ? -1 : Math.min(...used.map((u) => distance(q, u)));
              return gap(p) > gap(best) ? p : best;
            }, inner[0]!);
      const p = nearestFree(want, clear);
      used.push(p);
      spawns.push({ place: 'at', entity: spawn.entity, x: Math.round(p.x), y: Math.round(p.y) });
    }
  }
  for (const entity of companions) {
    const p = nearestFree({ x: start.x + 70, y: start.y }, 0);
    used.push(p);
    spawns.push({ place: 'at', entity, x: Math.round(p.x), y: Math.round(p.y) });
  }
  // The world's scenery: bigger things first (they need the room), then the rest, kinds taken in
  // turn; each copy where it's farthest from everything, behind the start (smaller y), on
  // walkable land (not its very edge), at least its own size away from its neighbours.
  const room = Math.min(SCENERY_COPIES, 200 - spawns.length);
  const places = inner.filter((p) => p.y < start.y - 40 && distance(p, start) >= SCENERY_CLEAR);
  // Landmarks (large things) are left to the land model, which already shows the picture's: made
  // again and stood on the open ground the camera follows the hero over, they filled the view
  // (benchmark/results/art-family-2026-11-25/).
  const order = (['medium', 'small'] as const).flatMap((size) =>
    scenery.filter((k) => k.size === size),
  );
  const most = Math.max(0, ...order.map((k) => SCENERY_SIZES[k.size].copies));
  let added = 0;
  let spent = 0;
  for (let copy = 0; copy < most; copy++)
    for (const { id, size } of order) {
      const cost = SCENERY_SIZES[size].triangles;
      if (copy >= SCENERY_SIZES[size].copies || added >= room) continue;
      if (spent + cost > SCENERY_TRIANGLES) continue;
      const needs = Math.max(56, SCENERY_SIZES[size].pixels * 0.75);
      let best: Point | undefined;
      let bestGap = needs;
      for (const p of places) {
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

/**
 * The game on its world's land (3D walk-around games), dressed with the world's things
 * (`scenery`: their names and sizes, each a decoration slot the build gives its made model); other games,
 * and scenes with a tile map or generated level, are unchanged.
 */
export function withGround(
  manifest: GameManifest,
  land: PreparedLand | undefined,
  scenery: readonly (string | SceneryThing)[] = [],
): GameManifest {
  if (!land || manifest.display?.view !== '3d' || !walksAround(manifest)) return manifest;
  const taken = new Set<string>([LAND_SLOT]);
  const ids = scenery.flatMap((thing) => {
    const { name, size = 'medium' } = typeof thing === 'string' ? { name: thing } : thing;
    const id = sceneryId(manifest, name, taken);
    return id ? [{ id, size }] : [];
  });
  let changed = false;
  const scenes = manifest.scenes.map((scene) => {
    if (scene.tiles || scene.generate) return scene;
    changed = true;
    return sceneOnLand(manifest, scene, land, ids);
  });
  if (!changed) return manifest;
  const used = new Set(scenes.flatMap((s) => s.spawns.map((p) => p.entity)));
  const placed = ids.filter(({ id }) => used.has(id));
  return {
    ...manifest,
    assets: {
      ...manifest.assets,
      [LAND_SLOT]: { kind: 'terrain' },
      ...Object.fromEntries(placed.map(({ id }) => [id, { kind: 'terrain' as const }])),
    },
    entities: {
      ...manifest.entities,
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
