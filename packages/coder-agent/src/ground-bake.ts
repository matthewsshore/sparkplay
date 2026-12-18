/**
 * A shaped ground from a model of the land (TASKS 12): the heights the hero walks on, read from
 * the model with the same fit the 3D view draws it with (`groundFit` in the SDK). Rays are
 * cast straight down onto the model's triangles with Rapier at evenly spaced points across the
 * scene; where a ray misses (past the island's edge) there is no land. The result is a
 * `scene.ground` (`GroundSchema` in `@sparkplay/spec`) for a 3D walk-around game.
 *
 * `bakeLand` also reads the land's color at each point (its texture, material and vertex
 * colors where the ray lands), which `landSurface` turns into water and paths for the layout.
 */
import { NodeIO, type Material } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { groundFit, type SceneSize } from '@sparkplay/sdk/headless';
import type { Ground } from '@sparkplay/spec';

/** The most grid points across a ground (the schema allows 128). */
export const GROUND_COLUMNS = 48;

/** A color, each channel 0-255 (sRGB). */
export type Rgb = readonly [number, number, number];

/** How a triangle is colored: its material's color, texture and the mesh's vertex colors. */
interface TriangleLook {
  factor: Rgb;
  /** The base color texture, decoded small (RGBA rows), when the material has one. */
  texture?: { data: Uint8Array; width: number; height: number };
  uvs?: Float32Array;
  colors?: Float32Array;
  /** The primitive's first vertex in `vertices` (its UVs and colors count from it). */
  base: number;
}

/** All the model's triangles, in its own units (node transforms applied). */
export async function landTriangles(
  file: string,
  /** Also read how each triangle is colored (textures are decoded: slower). */
  options: { looks?: boolean } = {},
): Promise<{
  vertices: Float32Array;
  indices: Uint32Array;
  /** With `looks`: per triangle, an index into `looks`. */
  lookOf?: Uint32Array;
  looks?: TriangleLook[];
}> {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const document = await io.read(file);
  const vertices: number[] = [];
  const indices: number[] = [];
  const lookOf: number[] = [];
  const looks: TriangleLook[] = [];
  const textures = new Map<Material, Promise<TriangleLook['texture']>>();
  const pending: Promise<void>[] = [];
  for (const scene of document.getRoot().listScenes())
    scene.traverse((node) => {
      const mesh = node.getMesh();
      if (!mesh) return;
      const m = node.getWorldMatrix();
      for (const primitive of mesh.listPrimitives()) {
        const position = primitive.getAttribute('POSITION');
        if (!position) continue;
        const base = vertices.length / 3;
        const p = [0, 0, 0];
        for (let i = 0; i < position.getCount(); i++) {
          position.getElement(i, p);
          const [x, y, z] = p as [number, number, number];
          vertices.push(
            m[0] * x + m[4] * y + m[8] * z + m[12],
            m[1] * x + m[5] * y + m[9] * z + m[13],
            m[2] * x + m[6] * y + m[10] * z + m[14],
          );
        }
        const before = indices.length;
        const index = primitive.getIndices();
        if (index)
          for (let i = 0; i < index.getCount(); i++) indices.push(base + index.getScalar(i));
        else for (let i = 0; i < position.getCount(); i++) indices.push(base + i);
        if (!options.looks) continue;
        const material = primitive.getMaterial();
        const f = material?.getBaseColorFactor() ?? [1, 1, 1, 1];
        const look: TriangleLook = {
          factor: [toSrgb(f[0]), toSrgb(f[1]), toSrgb(f[2])],
          base,
        };
        const uv = primitive.getAttribute('TEXCOORD_0');
        if (uv) {
          // Through getElement, so normalized integer UVs come out 0-1 too.
          const out = new Float32Array(uv.getCount() * 2);
          const e: number[] = [];
          for (let i = 0; i < uv.getCount(); i++) {
            uv.getElement(i, e);
            out.set([e[0]!, e[1]!], i * 2);
          }
          look.uvs = out;
        }
        const color = primitive.getAttribute('COLOR_0');
        if (color && color.getArray()) {
          // Vertex colors as RGB per vertex, 0-1 (normalized integers too).
          const out = new Float32Array(color.getCount() * 3);
          const e: number[] = [];
          for (let i = 0; i < color.getCount(); i++) {
            color.getElement(i, e);
            out.set([e[0]!, e[1]!, e[2]!], i * 3);
          }
          look.colors = out;
        }
        const texture = material?.getBaseColorTexture();
        if (material && texture && look.uvs) {
          let decoded = textures.get(material);
          if (!decoded) {
            decoded = decodeTexture(texture.getImage());
            textures.set(material, decoded);
          }
          pending.push(
            decoded.then((t) => {
              if (t) look.texture = t;
            }),
          );
        }
        looks.push(look);
        for (let t = before; t < indices.length; t += 3) lookOf.push(looks.length - 1);
      }
    });
  await Promise.all(pending);
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint32Array(indices),
    ...(options.looks && { lookOf: new Uint32Array(lookOf), looks }),
  };
}

/** Linear 0-1 to sRGB 0-255 (glTF color factors and vertex colors are linear). */
function toSrgb(v: number): number {
  const c = Math.min(1, Math.max(0, v));
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
}

/** A texture decoded small enough to sample quickly (256 px); undefined if it can't be read. */
async function decodeTexture(
  image: Uint8Array | null,
): Promise<TriangleLook['texture'] | undefined> {
  if (!image) return undefined;
  try {
    const { data, info } = await sharp(image)
      .resize(256, 256, { fit: 'fill' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { data: new Uint8Array(data), width: info.width, height: info.height };
  } catch {
    return undefined;
  }
}

/** The color of triangle `t` at a point on it (model units): texture x material x vertex. */
function colorAt(
  model: Awaited<ReturnType<typeof landTriangles>>,
  t: number,
  px: number,
  pz: number,
): Rgb | undefined {
  const { vertices, indices, lookOf, looks } = model;
  if (!lookOf || !looks || t < 0 || t * 3 + 2 >= indices.length) return undefined;
  const look = looks[lookOf[t]!]!;
  const ids = [indices[t * 3]!, indices[t * 3 + 1]!, indices[t * 3 + 2]!];
  // Barycentric weights in the ground plane (rays go straight down).
  const [a, b, c] = ids.map((i) => [vertices[i * 3]!, vertices[i * 3 + 2]!] as const) as [
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
  ];
  const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  let w: [number, number, number] = [1 / 3, 1 / 3, 1 / 3];
  if (Math.abs(det) > 1e-12) {
    const w0 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (pz - c[1])) / det;
    const w1 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (pz - c[1])) / det;
    w = [w0, w1, 1 - w0 - w1].map((v) => Math.min(1, Math.max(0, v))) as typeof w;
  }
  const rgb = [look.factor[0], look.factor[1], look.factor[2]];
  if (look.texture && look.uvs) {
    let u = 0;
    let v = 0;
    ids.forEach((i, k) => {
      u += w[k]! * look.uvs![(i - look.base) * 2]!;
      v += w[k]! * look.uvs![(i - look.base) * 2 + 1]!;
    });
    const { data, width, height } = look.texture;
    const wrap = (x: number) => x - Math.floor(x);
    const tx = Math.min(width - 1, Math.floor(wrap(u) * width));
    const ty = Math.min(height - 1, Math.floor(wrap(v) * height));
    const o = (ty * width + tx) * 3;
    for (let k = 0; k < 3; k++) rgb[k] = (rgb[k]! * data[o + k]!) / 255;
  }
  if (look.colors) {
    for (let k = 0; k < 3; k++) {
      let linear = 0;
      ids.forEach((i, j) => (linear += w[j]! * look.colors![(i - look.base) * 3 + k]!));
      rgb[k] = (rgb[k]! * toSrgb(linear)) / 255;
    }
  }
  return [Math.round(rgb[0]!), Math.round(rgb[1]!), Math.round(rgb[2]!)];
}

/**
 * Finds the triangle under a point hit from above (model units): among the triangles covering
 * it in the ground plane, the one whose surface there is nearest the hit's height. Triangles are
 * bucketed on a grid, so each look is quick.
 */
function triangleFinder(
  vertices: Float32Array,
  indices: Uint32Array,
): (x: number, y: number, z: number) => number | undefined {
  const count = indices.length / 3;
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
  const cells = 128;
  const sx = cells / Math.max(1e-9, maxX - minX);
  const sz = cells / Math.max(1e-9, maxZ - minZ);
  const cell = (v: number, lo: number, s: number) =>
    Math.min(cells - 1, Math.max(0, Math.floor((v - lo) * s)));
  const buckets: number[][] = Array.from({ length: cells * cells }, () => []);
  for (let t = 0; t < count; t++) {
    const ids = [indices[t * 3]!, indices[t * 3 + 1]!, indices[t * 3 + 2]!];
    const xs = ids.map((i) => vertices[i * 3]!);
    const zs = ids.map((i) => vertices[i * 3 + 2]!);
    const c0 = cell(Math.min(...xs), minX, sx);
    const c1 = cell(Math.max(...xs), minX, sx);
    const r0 = cell(Math.min(...zs), minZ, sz);
    const r1 = cell(Math.max(...zs), minZ, sz);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) buckets[r * cells + c]!.push(t);
  }
  return (x, y, z) => {
    let best: number | undefined;
    let bestGap = Infinity;
    for (const t of buckets[cell(z, minZ, sz) * cells + cell(x, minX, sx)]!) {
      const at = (k: number) => {
        const i = indices[t * 3 + k]!;
        return [vertices[i * 3]!, vertices[i * 3 + 1]!, vertices[i * 3 + 2]!] as const;
      };
      const a = at(0);
      const b = at(1);
      const c = at(2);
      const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(det) < 1e-12) continue;
      const w0 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det;
      const w1 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det;
      const w2 = 1 - w0 - w1;
      const e = -1e-6;
      if (w0 < e || w1 < e || w2 < e) continue;
      const gap = Math.abs(w0 * a[1] + w1 * b[1] + w2 * c[1] - y);
      if (gap < bestGap) {
        best = t;
        bestGap = gap;
      }
    }
    return best;
  };
}

/**
 * Reads a ground from a land model for a scene of `size`: `columns` points across (and as many
 * rows as keep them square). `slot` is the terrain slot that will draw the model.
 */
export async function bakeGround(
  file: string,
  size: SceneSize,
  slot: string,
  columns = GROUND_COLUMNS,
): Promise<Ground> {
  return (await bakeLand(file, size, slot, columns, { colors: false })).ground;
}

/** How far from a grid point its extra color samples are, in grid steps (a small cross). */
const COLOR_SAMPLES = [
  [0, 0],
  [-0.3, 0],
  [0.3, 0],
  [0, -0.3],
  [0, 0.3],
] as const;

/**
 * `bakeGround`, plus the land's color at each point (`colors`, row by row like the heights;
 * undefined where there is no land): the average of a few rays around the point, so one
 * flower in the texture doesn't color the whole point.
 */
export async function bakeLand(
  file: string,
  size: SceneSize,
  slot: string,
  columns = GROUND_COLUMNS,
  options: { colors?: boolean } = {},
): Promise<{ ground: Ground; colors: (Rgb | undefined)[] }> {
  const withColors = options.colors ?? true;
  const model = await landTriangles(file, { looks: withColors });
  const { vertices, indices } = model;
  if (indices.length < 3) throw new Error(`The land model ${file} has no triangles.`);
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (let i = 0; i < vertices.length; i += 3) {
    min.x = Math.min(min.x, vertices[i]!);
    max.x = Math.max(max.x, vertices[i]!);
    min.y = Math.min(min.y, vertices[i + 1]!);
    max.y = Math.max(max.y, vertices[i + 1]!);
    min.z = Math.min(min.z, vertices[i + 2]!);
    max.z = Math.max(max.z, vertices[i + 2]!);
  }
  const fit = groundFit({ min, max }, size);
  const rows = Math.max(
    2,
    Math.min(128, Math.round(((columns - 1) * size.height) / size.width) + 1),
  );
  const R = await import('@dimforge/rapier3d-deterministic-compat');
  await R.init();
  const world = new R.World({ x: 0, y: 0, z: 0 });
  const finder = withColors ? triangleFinder(vertices, indices) : undefined;
  try {
    world.createCollider(R.ColliderDesc.trimesh(vertices, indices));
    world.step();
    const data: number[] = [];
    const colors: (Rgb | undefined)[] = [];
    const top = max.y + 1;
    const stepX = size.width / (columns - 1);
    const stepY = size.height / (rows - 1);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < columns; c++) {
        const x = (c * size.width) / (columns - 1);
        const y = (r * size.height) / (rows - 1);
        const ray = new R.Ray(
          { x: (x - fit.offsetX) / fit.scale, y: top, z: (y - fit.offsetY) / fit.scale },
          { x: 0, y: -1, z: 0 },
        );
        const hit = world.castRay(ray, top - min.y + 1, true);
        data.push(
          hit
            ? Math.min(
                4000,
                Math.round(((top - hit.timeOfImpact) * fit.scale + fit.offsetHeight) * 10) / 10,
              )
            : -1,
        );
        if (!withColors) continue;
        if (!hit) {
          colors.push(undefined);
          continue;
        }
        const sum = [0, 0, 0];
        let n = 0;
        for (const [dx, dy] of COLOR_SAMPLES) {
          const mx = (x + dx * stepX - fit.offsetX) / fit.scale;
          const mz = (y + dy * stepY - fit.offsetY) / fit.scale;
          const sample = world.castRay(
            new R.Ray({ x: mx, y: top, z: mz }, { x: 0, y: -1, z: 0 }),
            top - min.y + 1,
            true,
          );
          if (!sample) continue;
          const t = finder!(mx, top - sample.timeOfImpact, mz);
          const rgb = t === undefined ? undefined : colorAt(model, t, mx, mz);
          if (!rgb) continue;
          for (let k = 0; k < 3; k++) sum[k] = sum[k]! + rgb[k]!;
          n++;
        }
        colors.push(
          n
            ? [Math.round(sum[0]! / n), Math.round(sum[1]! / n), Math.round(sum[2]! / n)]
            : undefined,
        );
      }
    return { ground: { slot, heights: { columns, rows, data } }, colors };
  } finally {
    world.free();
  }
}
