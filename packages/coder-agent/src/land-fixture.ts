/**
 * A made-up land model for tests and `pnpm look-gallery --land`: a diorama like the ones the 3D
 * maker returns (one textured mesh), with what the layout has to handle. Seen from above, with
 * the front (the camera's side) at the bottom:
 *
 * - an oval island of green grass, with a few lone blue and white specks (flowers, stones);
 * - a pond right of the middle, a little lower than the grass;
 * - a sandy path winding from the front edge to the back;
 * - a high, small grassy terrace at the back left, behind a cliff too steep to walk up;
 *
 * Free and the same every time: no model, no randomness.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';

/** Model units: the island spans x -2..2 and z -1.5..1.5 (z grows toward the front). */
const HALF = { x: 2, z: 1.5 } as const;
/** Grid of the mesh (quads across and deep). */
const QUADS = { x: 120, z: 90 } as const;
/** The texture's size (pixels). */
const TEXTURE = 256;

export const FIXTURE_COLORS = {
  grass: [86, 160, 70],
  water: [52, 120, 200],
  path: [214, 186, 132],
  terrace: [70, 140, 60],
  flower: [70, 110, 230],
  stone: [235, 235, 235],
} as const;

/** What the fixture has at a point (model units): no land, or its kind and height. */
export function fixtureAt(
  x: number,
  z: number,
): { kind: 'grass' | 'water' | 'path' | 'terrace'; height: number } | undefined {
  if (Math.hypot(x / HALF.x, z / HALF.z) > 1) return undefined;
  // The pond: an oval right of the middle, sunk a little.
  if (Math.hypot((x - 0.7) / 0.55, (z - 0.05) / 0.4) <= 1) return { kind: 'water', height: 0.03 };
  // The terrace: back left, much higher (a cliff all round it).
  if (Math.hypot((x + 1.05) / 0.45, (z + 0.75) / 0.35) <= 1)
    return { kind: 'terrace', height: 0.9 };
  // The path: a gentle S from the front edge to the back, about 0.16 wide.
  const centre = -0.15 + 0.35 * Math.sin(z * 1.6);
  if (Math.abs(x - centre) <= 0.08) return { kind: 'path', height: 0.08 };
  return { kind: 'grass', height: 0.1 + 0.03 * Math.sin(x * 2.1) * Math.cos(z * 1.7) };
}

/** The texture: each pixel the color of the fixture under it, with lone specks on the grass. */
async function texture(): Promise<Uint8Array> {
  const raw = new Uint8Array(TEXTURE * TEXTURE * 3);
  for (let py = 0; py < TEXTURE; py++)
    for (let px = 0; px < TEXTURE; px++) {
      const x = ((px + 0.5) / TEXTURE) * 2 * HALF.x - HALF.x;
      const z = ((py + 0.5) / TEXTURE) * 2 * HALF.z - HALF.z;
      const at = fixtureAt(x, z);
      let color: readonly number[] = FIXTURE_COLORS.grass;
      if (at?.kind === 'water') color = FIXTURE_COLORS.water;
      else if (at?.kind === 'path') color = FIXTURE_COLORS.path;
      else if (at?.kind === 'terrace') color = FIXTURE_COLORS.terrace;
      // Specks: a blue flower and a white stone now and then, a few pixels each.
      else if ((px * 7 + py * 13) % 197 < 3) color = FIXTURE_COLORS.flower;
      else if ((px * 11 + py * 5) % 211 < 3) color = FIXTURE_COLORS.stone;
      raw.set(color, (py * TEXTURE + px) * 3);
    }
  return new Uint8Array(
    await sharp(Buffer.from(raw), { raw: { width: TEXTURE, height: TEXTURE, channels: 3 } })
      .png()
      .toBuffer(),
  );
}

/** Writes the fixture land model (GLB) into `dir` and returns its path. */
export async function writeFixtureLand(dir: string): Promise<string> {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const positions: number[] = [];
  const uvs: number[] = [];
  const index = new Map<number, number>();
  const vertex = (i: number, j: number): number | undefined => {
    const key = j * (QUADS.x + 1) + i;
    if (index.has(key)) return index.get(key);
    const x = -HALF.x + (i / QUADS.x) * 2 * HALF.x;
    const z = -HALF.z + (j / QUADS.z) * 2 * HALF.z;
    const at = fixtureAt(x, z);
    if (!at) return undefined;
    index.set(key, positions.length / 3);
    positions.push(x, at.height, z);
    uvs.push((x + HALF.x) / (2 * HALF.x), (z + HALF.z) / (2 * HALF.z));
    return index.get(key);
  };
  const triangles: number[] = [];
  for (let j = 0; j < QUADS.z; j++)
    for (let i = 0; i < QUADS.x; i++) {
      const a = vertex(i, j);
      const b = vertex(i + 1, j);
      const c = vertex(i + 1, j + 1);
      const d = vertex(i, j + 1);
      if (a === undefined || b === undefined || c === undefined || d === undefined) continue;
      triangles.push(a, d, b, b, d, c);
    }
  const image = doc
    .createTexture('land')
    .setImage(await texture())
    .setMimeType('image/png');
  const material = doc.createMaterial('land').setBaseColorTexture(image).setRoughnessFactor(1);
  const primitive = doc
    .createPrimitive()
    .setMaterial(material)
    .setAttribute(
      'POSITION',
      doc.createAccessor().setType('VEC3').setArray(new Float32Array(positions)).setBuffer(buffer),
    )
    .setAttribute(
      'TEXCOORD_0',
      doc.createAccessor().setType('VEC2').setArray(new Float32Array(uvs)).setBuffer(buffer),
    )
    .setIndices(
      doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(triangles)).setBuffer(buffer),
    );
  doc
    .createScene()
    .addChild(doc.createNode('land').setMesh(doc.createMesh().addPrimitive(primitive)));
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'land.glb');
  await new NodeIO().write(file, doc);
  return file;
}
