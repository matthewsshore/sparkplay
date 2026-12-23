/**
 * Stand-ins for what the 3D maker gives (free, the same every time), each with a fault seen in
 * the 2026-12-22 made benchmark, for tests and for looking at a fix in a game:
 *
 * - `caped-toaster`: a red cape whose back is pale grey, lying against the body in the middle;
 * - `burnt-toast`: a flat slice in deep shoes, a thin strip from the side;
 * - `pickle-car`: a creature sitting in a car on four wheels.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';

type Vec = readonly [number, number, number];
export type StandIn = 'caped-toaster' | 'burnt-toast' | 'pickle-car';

export const CAPE_RED: Vec = [214, 32, 32];
export const CAPE_PALE: Vec = [222, 208, 206];
export const BODY_GREY: Vec = [206, 206, 210];

/** The texture: every face gets a square of its own. */
const CELL = 32;
const CELLS = 16;

/** Builds one textured mesh out of colored faces. */
export class FacesModel {
  readonly #positions: number[] = [];
  readonly #uvs: number[] = [];
  readonly #indices: number[] = [];
  readonly #colors: Vec[] = [];

  /** A face from `at` along `u` and `v`, looking toward u x v, cut into `cuts` x `cuts`. */
  face(at: Vec, u: Vec, v: Vec, color: Vec, cuts = 6): this {
    const cell = this.#colors.push(color) - 1;
    const first = this.#positions.length / 3;
    for (let j = 0; j <= cuts; j++)
      for (let i = 0; i <= cuts; i++) {
        const [s, t] = [i / cuts, j / cuts];
        this.#positions.push(...[0, 1, 2].map((k) => at[k]! + u[k]! * s + v[k]! * t));
        this.#uvs.push(
          ((cell % CELLS) + 0.1 + 0.8 * s) / CELLS,
          (Math.floor(cell / CELLS) + 0.1 + 0.8 * t) / CELLS,
        );
      }
    for (let j = 0; j < cuts; j++)
      for (let i = 0; i < cuts; i++) {
        const a = first + j * (cuts + 1) + i;
        this.#indices.push(a, a + 1, a + cuts + 2, a, a + cuts + 2, a + cuts + 1);
      }
    return this;
  }

  /** A box around `middle`; `color` for every side, or its front, back and the rest. */
  box(middle: Vec, size: Vec, front: Vec, back = front, rest = front): this {
    const [w, h, d] = size;
    const [x, y, z] = middle.map((m, k) => m - size[k]! / 2) as [number, number, number];
    return this.face([x, y, z + d], [w, 0, 0], [0, h, 0], front)
      .face([x + w, y, z], [-w, 0, 0], [0, h, 0], back)
      .face([x + w, y, z + d], [0, 0, -d], [0, h, 0], rest)
      .face([x, y, z], [0, 0, d], [0, h, 0], rest)
      .face([x, y + h, z + d], [w, 0, 0], [0, 0, -d], rest)
      .face([x, y, z], [w, 0, 0], [0, 0, d], rest);
  }

  async document(): Promise<Document> {
    const side = CELL * CELLS;
    const data = Buffer.alloc(side * side * 3);
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        const cell = Math.floor(y / CELL) * CELLS + Math.floor(x / CELL);
        const color = this.#colors[cell] ?? [0, 0, 0];
        for (const k of [0, 1, 2]) data[(y * side + x) * 3 + k] = color[k]!;
      }
    const png = await sharp(data, { raw: { width: side, height: side, channels: 3 } })
      .png()
      .toBuffer();
    const doc = new Document();
    const buffer = doc.createBuffer();
    const accessor = (type: 'VEC3' | 'VEC2' | 'SCALAR', array: Float32Array | Uint32Array) =>
      doc
        .createAccessor()
        .setType(type)
        .setArray(array as Float32Array<ArrayBuffer>)
        .setBuffer(buffer);
    const material = doc
      .createMaterial()
      .setMetallicFactor(0)
      .setRoughnessFactor(0.8)
      .setBaseColorTexture(
        doc.createTexture().setImage(new Uint8Array(png)).setMimeType('image/png'),
      );
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(this.#positions)))
      .setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(this.#uvs)))
      .setIndices(accessor('SCALAR', new Uint32Array(this.#indices)))
      .setMaterial(material);
    doc.createScene().addChild(doc.createNode('Body').setMesh(doc.createMesh().addPrimitive(prim)));
    return doc;
  }
}

const WHITE: Vec = [245, 245, 240];
const BLACK: Vec = [24, 22, 24];

/** Two eyes and a mouth on a front face at depth `z`. */
function withFace(m: FacesModel, y: number, z: number): FacesModel {
  for (const x of [-0.17, 0.17])
    m.box([x, y, z], [0.16, 0.18, 0.03], WHITE).box([x, y, z + 0.02], [0.07, 0.09, 0.03], BLACK);
  return m.box([0, y - 0.2, z], [0.2, 0.06, 0.03], [190, 60, 60]);
}

/** A stand-in as the 3D maker would give it: its front toward +z, its back as it came out. */
export function standIn(kind: StandIn): Promise<Document> {
  const m = new FacesModel();
  if (kind === 'burnt-toast') {
    const [burnt, crust, shoe] = [
      [62, 38, 28],
      [196, 116, 44],
      [236, 132, 40],
    ] as Vec[];
    m.box([0, 0.6, 0], [0.9, 0.9, 0.16], burnt!, BLACK, crust);
    for (const x of [-0.22, 0.22]) m.box([x, 0.07, 0.06], [0.24, 0.14, 0.4], shoe!);
    return withFace(m, 0.7, 0.09).document();
  }
  if (kind === 'pickle-car') {
    const [car, tire, pickle] = [
      [40, 120, 220],
      [40, 40, 44],
      [96, 160, 60],
    ] as Vec[];
    m.box([0, 0.3, 0], [0.7, 0.26, 1.4], car!).box([0, 0.72, -0.1], [0.36, 0.7, 0.36], pickle!);
    for (const x of [-0.38, 0.38])
      for (const z of [-0.42, 0.42]) m.box([x, 0.16, z], [0.14, 0.32, 0.32], tire!);
    for (const x of [-0.08, 0.08]) m.box([x, 0.88, 0.09], [0.1, 0.12, 0.03], WHITE);
    return m.document();
  }
  m.box([0, 0.55, 0], [0.8, 0.7, 0.5], BODY_GREY);
  for (const x of [-0.2, 0.2]) m.box([x, 0.1, 0.05], [0.18, 0.2, 0.3], [250, 190, 30]);
  withFace(m, 0.62, 0.26);
  // The cape: its back is one pale sheet, wider than the body; its front shows at both sides
  // only, because in the middle it lies against the body.
  const [low, tall, back, front] = [0.2, 0.62, -0.3, -0.27];
  m.face([0.75, low, back], [-1.5, 0, 0], [0, tall, 0], CAPE_PALE, 12);
  for (const x of [-0.75, 0.375]) m.face([x, low, front], [0.375, 0, 0], [0, tall, 0], CAPE_RED, 3);
  return m.document();
}

/** Writes a stand-in to `file` (a GLB), after `change` if there's one (such as shrinking it). */
export async function writeStandIn(
  kind: StandIn,
  file: string,
  change?: (doc: Document) => Promise<void>,
): Promise<string> {
  const doc = await standIn(kind);
  await change?.(doc);
  mkdirSync(dirname(file), { recursive: true });
  await new NodeIO()
    .registerExtensions((await import('@gltf-transform/extensions')).ALL_EXTENSIONS)
    .write(file, doc);
  return file;
}
