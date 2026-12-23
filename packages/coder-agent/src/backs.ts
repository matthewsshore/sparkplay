/**
 * The backs of made models. A 3D maker sees one picture, the front, and guesses the rest: a red
 * cape came back pale grey from behind (the toaster of the 2026-12-22 made benchmark), and behind
 * is where a walk-around game's camera sits. Two repairs, both free, while a model is shrunk:
 *
 * - **Thin sheets keep their color** (`keepBackColors`): on a cape, a flag or a wing, whose front
 *   and back are a hair apart, a back that came out washed out is painted the color the picture
 *   shows on the front of the same sheet. It only acts when that color is strong and the same all
 *   over the front, and only on a pale back: a penguin's dark back, a black outline or a back in
 *   another color stay as they came.
 * - **Open surfaces show from both sides** (`showOpenSides`): a sheet with no thickness at all is
 *   see-through from behind unless its material says it has two sides.
 */
import type { Document, Material, Primitive } from '@gltf-transform/core';
import sharp from 'sharp';

type Vec = readonly [number, number, number];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

interface Triangle {
  points: readonly [Vec, Vec, Vec];
  uv: readonly [number, number][];
  middle: Vec;
  normal: Vec;
  area: number;
  /** The triangles sharing an edge with it. */
  beside: number[];
  /** Its color in the texture, 0-1. */
  color: Vec;
}

/** Thicker than this (a share of the model's longest side) isn't a sheet. */
const SHEET = 0.05;
/** A front color this strong and this even is the sheet's color. */
const STRONG = 0.45;
const SAME_HUE = 25;
const EVEN = 0.7;
/** The size of the grid the front view is drawn on, to know what the picture could show. */
const VIEW = 256;

/** Hue (degrees) and strength (0 grey, 1 pure) of a color. */
function hueOf([r, g, b]: Vec): { hue: number; strength: number; bright: number } {
  const most = Math.max(r, g, b);
  const range = most - Math.min(r, g, b);
  const sector =
    range === 0
      ? 0
      : most === r
        ? ((g - b) / range + 6) % 6
        : most === g
          ? (b - r) / range + 2
          : (r - g) / range + 4;
  return { hue: sector * 60, strength: most === 0 ? 0 : range / most, bright: most };
}
const hueApart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** An edge's key by where its ends are: seams in the texture split points that touch. */
function edgesOf(points: readonly Vec[], grid: number): string[] {
  const keys = points.map((p) => p.map((v) => Math.round(v / grid)).join(','));
  return keys.map((k, i) => [k, keys[(i + 1) % 3]!].sort().join('|'));
}

/** A primitive's triangles as it stands (front toward +z), or none if it can't be read. */
function trianglesOf(prim: Primitive, matrix: readonly number[] | undefined): Triangle[] {
  const position = prim.getAttribute('POSITION');
  const uv = prim.getAttribute('TEXCOORD_0');
  if (!position || prim.getMode() !== 4) return [];
  const index = prim.getIndices();
  const count = index?.getCount() ?? position.getCount();
  const point = (i: number): Vec => {
    const [x, y, z] = position.getElement<[number, number, number]>(i, [0, 0, 0]);
    if (!matrix) return [x, y, z];
    const m = matrix;
    const row = (r: number) => m[r]! * x + m[4 + r]! * y + m[8 + r]! * z + m[12 + r]!;
    return [row(0), row(1), row(2)];
  };
  const triangles: Triangle[] = [];
  for (let i = 0; i + 2 < count; i += 3) {
    const ids = [0, 1, 2].map((k) => index?.getScalar(i + k) ?? i + k);
    const points = ids.map(point) as [Vec, Vec, Vec];
    const n = cross(sub(points[1], points[0]), sub(points[2], points[0]));
    const twice = Math.hypot(...n);
    if (twice === 0) continue;
    triangles.push({
      points,
      uv: uv ? ids.map((id) => uv.getElement<[number, number]>(id, [0, 0])) : [],
      middle: [0, 1, 2].map((k) => (points[0][k]! + points[1][k]! + points[2][k]!) / 3) as [
        number,
        number,
        number,
      ],
      normal: [n[0] / twice, n[1] / twice, n[2] / twice],
      area: twice / 2,
      beside: [],
      color: [0, 0, 0],
    });
  }
  return triangles;
}

function sizeOf(triangles: readonly Triangle[]): { low: Vec; longest: number; size: Vec } {
  const low: [number, number, number] = [Infinity, Infinity, Infinity];
  const high: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const t of triangles)
    for (const p of t.points)
      for (const k of [0, 1, 2] as const) {
        low[k] = Math.min(low[k], p[k]);
        high[k] = Math.max(high[k], p[k]);
      }
  const size = sub(high, low);
  return { low, size, longest: Math.max(...size) };
}

/** Each triangle's opposite across a thin sheet (-1 for none): what a short ray inward meets. */
function oppositesOf(triangles: readonly Triangle[], longest: number, low: Vec): number[] {
  const reach = longest * SHEET;
  const cell = (v: number, k: 0 | 1 | 2) => Math.floor((v - low[k]) / reach);
  const cells = new Map<string, number[]>();
  triangles.forEach((t, i) => {
    const from = ([0, 1, 2] as const).map((k) => cell(Math.min(...t.points.map((p) => p[k])), k));
    const to = ([0, 1, 2] as const).map((k) => cell(Math.max(...t.points.map((p) => p[k])), k));
    for (let x = from[0]!; x <= to[0]!; x++)
      for (let y = from[1]!; y <= to[1]!; y++)
        for (let z = from[2]!; z <= to[2]!; z++) {
          const key = `${x},${y},${z}`;
          const list = cells.get(key);
          if (list) list.push(i);
          else cells.set(key, [i]);
        }
  });
  return triangles.map((t, i) => {
    const inward: Vec = [-t.normal[0], -t.normal[1], -t.normal[2]];
    const seen = new Set<number>();
    let best = -1;
    let nearest = reach;
    // The ray is one cell long, so its two ends' cells and those between cover it.
    for (const step of [0, 0.25, 0.5, 0.75, 1]) {
      const at = ([0, 1, 2] as const).map((k) => cell(t.middle[k] + inward[k] * reach * step, k));
      for (const j of cells.get(at.join(',')) ?? []) {
        if (j === i || seen.has(j)) continue;
        seen.add(j);
        const other = triangles[j]!;
        if (dot(other.normal, t.normal) > -0.5) continue;
        const away = rayMeets(t.middle, inward, other.points);
        if (away !== undefined && away < nearest) {
          nearest = away;
          best = j;
        }
      }
    }
    return best;
  });
}

/** How far along a ray it meets a triangle (Möller-Trumbore), or undefined. */
function rayMeets(from: Vec, along: Vec, [a, b, c]: Triangle['points']): number | undefined {
  const e1 = sub(b, a);
  const e2 = sub(c, a);
  const p = cross(along, e2);
  const det = dot(e1, p);
  if (Math.abs(det) < 1e-12) return undefined;
  const s = sub(from, a);
  const u = dot(s, p) / det;
  const q = cross(s, e1);
  const v = dot(along, q) / det;
  if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) return undefined;
  const far = dot(e2, q) / det;
  return far > 0 ? far : undefined;
}

/** Calls `each` with every grid point inside a triangle, and its three weights there. */
function eachInside(
  points: readonly (readonly [number, number])[],
  width: number,
  height: number,
  spread: number,
  each: (x: number, y: number, weights: Vec) => void,
): void {
  const [a, b, c] = points as [[number, number], [number, number], [number, number]];
  const twice = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  if (Math.abs(twice) < 1e-9) return;
  const side = (p: readonly number[], q: readonly number[], x: number, y: number) =>
    (q[0]! - p[0]!) * (y - p[1]!) - (x - p[0]!) * (q[1]! - p[1]!);
  const length = (p: readonly number[], q: readonly number[]) =>
    Math.hypot(q[0]! - p[0]!, q[1]! - p[1]!);
  // How far outside each edge still counts (`spread` grid points), in weights.
  const slack = [length(b, c), length(c, a), length(a, b)].map(
    (l) => (-spread * l) / Math.abs(twice) - 1e-9,
  );
  const range = (k: 0 | 1, limit: number) => [
    Math.max(0, Math.floor(Math.min(a[k], b[k], c[k]) - spread - 0.5)),
    Math.min(limit - 1, Math.ceil(Math.max(a[k], b[k], c[k]) + spread)),
  ];
  const [x0, x1] = range(0, width) as [number, number];
  const [y0, y1] = range(1, height) as [number, number];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const [px, py] = [x + 0.5, y + 0.5];
      const w: Vec = [
        side(b, c, px, py) / twice,
        side(c, a, px, py) / twice,
        side(a, b, px, py) / twice,
      ];
      if (w[0] >= slack[0]! && w[1] >= slack[1]! && w[2] >= slack[2]!) each(x, y, w);
    }
}

/** Which triangles show in a view from the front: the picture the model was made from. */
function shownInFront(triangles: readonly Triangle[], box: ReturnType<typeof sizeOf>): boolean[] {
  const scale = (VIEW - 1) / box.longest;
  const flat = (p: Vec): [number, number] => [
    (p[0] - box.low[0]) * scale,
    (p[1] - box.low[1]) * scale,
  ];
  const depth = new Float64Array(VIEW * VIEW).fill(-Infinity);
  for (const t of triangles)
    eachInside(t.points.map(flat), VIEW, VIEW, 0, (x, y, w) => {
      const z = w[0] * t.points[0][2] + w[1] * t.points[1][2] + w[2] * t.points[2][2];
      const at = y * VIEW + x;
      if (z > depth[at]!) depth[at] = z;
    });
  return triangles.map((t) => {
    if (t.normal[2] < 0.15) return false;
    const [x, y] = flat(t.middle);
    const near = depth[Math.floor(y) * VIEW + Math.floor(x)]!;
    return t.middle[2] >= near - box.longest * 0.015;
  });
}

/** Joins each triangle to those sharing an edge with it. */
function joinEdges(triangles: readonly Triangle[], longest: number): void {
  const at = new Map<string, number[]>();
  triangles.forEach((t, i) => {
    for (const key of edgesOf(t.points, longest * 1e-4)) at.set(key, [...(at.get(key) ?? []), i]);
  });
  for (const list of at.values())
    for (const i of list) for (const j of list) if (i !== j) triangles[i]!.beside.push(j);
}

const average = (triangles: readonly Triangle[], of: readonly number[]): Vec => {
  const sum = [0, 0, 0];
  let area = 0;
  for (const i of of) {
    const t = triangles[i]!;
    area += t.area;
    for (const k of [0, 1, 2]) sum[k]! += t.color[k]! * t.area;
  }
  return sum.map((v) => v / Math.max(area, 1e-12)) as [number, number, number];
};
const areaOf = (triangles: readonly Triangle[], of: readonly number[]) =>
  of.reduce((sum, i) => sum + triangles[i]!.area, 0);

/** Triangles of washed-out backs and the color each sheet's front shows. */
function washedBacks(triangles: Triangle[]): { color: Vec; backs: number[] }[] {
  const box = sizeOf(triangles);
  joinEdges(triangles, box.longest);
  const opposite = oppositesOf(triangles, box.longest, box.low);
  const shown = shownInFront(triangles, box);
  const whole = areaOf(
    triangles,
    triangles.map((_, i) => i),
  );
  const found: { color: Vec; backs: number[] }[] = [];
  const done = new Set<number>();
  for (let start = 0; start < triangles.length; start++) {
    if (opposite[start]! < 0 || done.has(start)) continue;
    // One sheet: thin triangles joined edge to edge, and front to back.
    const sheet: number[] = [];
    const next = [start];
    done.add(start);
    while (next.length) {
      const i = next.pop()!;
      sheet.push(i);
      for (const j of [...triangles[i]!.beside, opposite[i]!])
        if (opposite[j]! >= 0 && !done.has(j)) {
          done.add(j);
          next.push(j);
        }
    }
    const area = areaOf(triangles, sheet);
    if (area < whole * 0.02) continue;

    // The color the picture shows on it: strong, and the same nearly all over.
    const front = sheet.filter((i) => shown[i]);
    const strong = front.filter((i) => hueOf(triangles[i]!.color).strength >= STRONG);
    const { hue } = hueOf(average(triangles, strong));
    const same = strong.filter((i) => hueApart(hueOf(triangles[i]!.color).hue, hue) <= SAME_HUE);
    const frontArea = areaOf(triangles, front);
    if (frontArea < area * 0.05 || areaOf(triangles, same) < frontArea * EVEN) continue;
    const color = average(triangles, same);

    const pale = (i: number) => {
      const { strength, bright } = hueOf(triangles[i]!.color);
      return (
        !shown[i] &&
        triangles[i]!.normal[2] < -0.2 &&
        bright > 0.45 &&
        strength < hueOf(color).strength * 0.5
      );
    };
    const backs = sheet.filter(pale);
    if (areaOf(triangles, backs) < area * 0.1) continue;
    found.push({
      color,
      backs: [...backs, ...restOfBack(triangles, backs, pale, opposite, area * 2)],
    });
  }
  return found;
}

/**
 * The rest of a sheet's pale back, where it lies against the body and so isn't thin: what goes
 * on smoothly from it in the same pale color, to the sheet's other side if it shows on both. If
 * that runs on and on (over `most`) it's the body, not the sheet, and none of it is taken.
 */
function restOfBack(
  triangles: readonly Triangle[],
  backs: readonly number[],
  pale: (i: number) => boolean,
  opposite: readonly number[],
  most: number,
): number[] {
  const from = average(triangles, backs);
  const taken = new Set(backs);
  const next = [...backs];
  const rest: number[] = [];
  let area = 0;
  while (next.length) {
    const i = next.pop()!;
    for (const j of triangles[i]!.beside) {
      const t = triangles[j]!;
      if (taken.has(j) || !pale(j)) continue;
      if (dot(t.normal, triangles[i]!.normal) < 0.85) continue;
      if (Math.hypot(...sub(t.color, from)) > 0.2) continue;
      taken.add(j);
      rest.push(j);
      next.push(j);
      if (opposite[j]! < 0) area += t.area;
      if (area > most) return [];
    }
  }
  return rest;
}

/** A texture's pixels, to read and paint. */
interface Pixels {
  data: Buffer;
  width: number;
  height: number;
  channels: number;
}

/** A triangle's corners on the texture, in pixels (a repeated texture's tile brought home). */
function onTexture(t: Triangle, { width, height }: Pixels): [number, number][] {
  const home = [0, 1].map((k) => Math.floor(Math.min(...t.uv.map((p) => p[k]!)) + 1e-6));
  return t.uv.map(([u, v]) => [(u - home[0]!) * width, (v - home[1]!) * height]);
}

function readColor(t: Triangle, pixels: Pixels): Vec {
  const corners = onTexture(t, pixels);
  const sum = [0, 0, 0];
  const spots = [
    [1, 1, 1],
    [4, 1, 1],
    [1, 4, 1],
    [1, 1, 4],
  ];
  for (const w of spots) {
    const total = w[0]! + w[1]! + w[2]!;
    const [x, y] = [0, 1].map((k) =>
      Math.floor(corners.reduce((s, c, i) => s + c[k]! * w[i]!, 0) / total),
    ) as [number, number];
    const at =
      (Math.min(Math.max(y, 0), pixels.height - 1) * pixels.width +
        Math.min(Math.max(x, 0), pixels.width - 1)) *
      pixels.channels;
    for (const k of [0, 1, 2]) sum[k]! += pixels.data[at + k]! / 255 / spots.length;
  }
  return sum as [number, number, number];
}

/** Paints washed-out backs, keeping their light and dark; pixels other triangles use stay. */
function paint(
  triangles: readonly Triangle[],
  washed: readonly { color: Vec; backs: number[] }[],
  pixels: Pixels,
): void {
  const { data, width, height, channels } = pixels;
  const painted = new Set(washed.flatMap((w) => w.backs));
  const kept = new Uint8Array(width * height);
  triangles.forEach((t, i) => {
    if (!painted.has(i))
      eachInside(onTexture(t, pixels), width, height, 0, (x, y) => (kept[y * width + x] = 1));
  });
  const light = (r: number, g: number, b: number) => 0.3 * r + 0.59 * g + 0.11 * b;
  for (const { color, backs } of washed) {
    const usual = light(...average(triangles, backs)) * 255;
    for (const i of backs)
      // A little past its edges, so a smaller or blurred texture doesn't let the pale back in.
      eachInside(onTexture(triangles[i]!, pixels), width, height, 2, (x, y) => {
        const spot = y * width + x;
        if (kept[spot]) return;
        kept[spot] = 1;
        const at = spot * channels;
        const now = light(data[at]!, data[at + 1]!, data[at + 2]!);
        const shade = Math.min(1.1, Math.max(0.75, now / Math.max(usual, 1)));
        for (const k of [0, 1, 2]) data[at + k] = Math.min(255, color[k]! * shade * 255);
      });
  }
}

/** Every primitive with the node matrix it's drawn with (none on a rig: its bones place it). */
function drawnPrimitives(doc: Document) {
  const drawn: { prim: Primitive; matrix: readonly number[] | undefined }[] = [];
  const seen = new Set<Primitive>();
  for (const node of doc.getRoot().listNodes())
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      if (seen.has(prim)) continue;
      seen.add(prim);
      drawn.push({ prim, matrix: node.getSkin() ? undefined : node.getWorldMatrix() });
    }
  return drawn;
}

/** Paints the washed-out backs of a model's thin sheets; gives how many triangles changed. */
export async function keepBackColors(doc: Document): Promise<number> {
  let changed = 0;
  for (const { prim, matrix } of drawnPrimitives(doc)) {
    const texture = prim.getMaterial()?.getBaseColorTexture();
    const image = texture?.getImage();
    if (!texture || !image || !prim.getAttribute('TEXCOORD_0')) continue;
    const triangles = trianglesOf(prim, matrix);
    if (triangles.length === 0) continue;
    const { data, info } = await sharp(image)
      .toColorspace('srgb')
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (info.channels < 3) continue;
    const pixels: Pixels = {
      data,
      width: info.width,
      height: info.height,
      channels: info.channels,
    };
    for (const t of triangles) t.color = readColor(t, pixels);
    const washed = washedBacks(triangles);
    if (washed.length === 0) continue;
    paint(triangles, washed, pixels);
    const { width, height, channels } = info;
    texture
      .setImage(
        new Uint8Array(await sharp(data, { raw: { width, height, channels } }).png().toBuffer()),
      )
      .setMimeType('image/png');
    if (texture.getURI()) texture.setURI(texture.getURI().replace(/\.\w+$/, '.png'));
    changed += new Set(washed.flatMap((w) => w.backs)).size;
  }
  return changed;
}

/** More open edges than this (a share of all) is a real opening, not a stray hole. */
const OPEN = 0.005;

/** Draws a model's open surfaces from both sides; a closed model stays as it is. */
export function showOpenSides(doc: Document): void {
  const open = new Set<Material>();
  for (const { prim, matrix } of drawnPrimitives(doc)) {
    const material = prim.getMaterial();
    if (!material || material.getDoubleSided()) continue;
    const triangles = trianglesOf(prim, matrix);
    if (triangles.length === 0) continue;
    const uses = new Map<string, number>();
    const grid = sizeOf(triangles).longest * 1e-4;
    for (const t of triangles)
      for (const key of edgesOf(t.points, grid)) uses.set(key, (uses.get(key) ?? 0) + 1);
    const loose = [...uses.values()].filter((n) => n === 1).length;
    if (loose > uses.size * OPEN) open.add(material);
  }
  for (const material of open) material.setDoubleSided(true);
}
