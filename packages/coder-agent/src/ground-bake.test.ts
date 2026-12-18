import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import { GroundSchema } from '@sparkplay/spec';
import { bakeGround, bakeLand } from './ground-bake.js';
import { FIXTURE_COLORS, writeFixtureLand } from './land-fixture.js';

/** A 2 x 2 square of land: the left half at height 0, the right half a step up at 0.5. */
async function stepModel(): Promise<string> {
  const doc = new Document();
  const buffer = doc.createBuffer();
  // Two quads (x from -1 to 0 at y 0, x from 0 to 1 at y 0.5), z from -1 to 1.
  const positions = new Float32Array([
    -1, 0, -1, 0, 0, -1, 0, 0, 1, -1, 0, 1, 0, 0.5, -1, 1, 0.5, -1, 1, 0.5, 1, 0, 0.5, 1,
  ]);
  const indices = new Uint32Array([0, 3, 1, 1, 3, 2, 4, 7, 5, 5, 7, 6]);
  const primitive = doc
    .createPrimitive()
    .setAttribute(
      'POSITION',
      doc.createAccessor().setType('VEC3').setArray(positions).setBuffer(buffer),
    )
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(indices).setBuffer(buffer));
  const node = doc.createNode('land').setMesh(doc.createMesh().addPrimitive(primitive));
  doc.createScene().addChild(node);
  const file = join(mkdtempSync(join(tmpdir(), 'land-')), 'land.glb');
  await new NodeIO().write(file, doc);
  return file;
}

describe('a ground read from a land model', () => {
  it('casts rays down with the view’s fit: heights where there is land, none past its edges', async () => {
    const file = await stepModel();
    // A scene twice as wide as deep: the square model fills the middle, with no land each side.
    const ground = await bakeGround(file, { width: 800, height: 400 }, 'world-land', 9);
    expect(GroundSchema.safeParse(ground).success).toBe(true);
    expect(ground.heights).toMatchObject({ columns: 9, rows: 5 });
    const row = ground.heights.data.slice(2 * 9, 3 * 9);
    // x = 0, 100 (left of the model): no land; 200-400: the low half; 500-600: the high half
    // (0.5 model units at 200 px per unit = 100 px); 700-800: no land.
    expect(row[0]).toBe(-1);
    expect(row[1]).toBe(-1);
    expect(row[3]).toBe(0);
    expect(row[5]).toBe(100);
    expect(row[8]).toBe(-1);
  });
});

describe("a land's colors", () => {
  it('reads the color under each point from the texture: grass, the pond, the path', async () => {
    const file = await writeFixtureLand(mkdtempSync(join(tmpdir(), 'land-')));
    const size = { width: 1600, height: 1200 };
    const { ground, colors } = await bakeLand(file, size, 'world-land', 41);
    const { columns } = ground.heights;
    expect(colors).toHaveLength(ground.heights.data.length);
    // Scene pixels to model units: the island (4 x 3 units) fills the scene, 400 px a unit.
    const at = (x: number, z: number) => {
      const c = Math.round(((x + 2) * 400) / (size.width / (columns - 1)));
      const r = Math.round(((z + 1.5) * 400) / (size.height / (ground.heights.rows - 1)));
      return colors[r * columns + c];
    };
    expect(at(0.7, 0.05)).toEqual([...FIXTURE_COLORS.water]);
    expect(at(-0.15, 0)).toEqual([...FIXTURE_COLORS.path]);
    // Grass (a few rays averaged, so a speck in the texture only tints it).
    const [r, g, b] = at(1.4, -0.6)!;
    expect(g).toBeGreaterThan(r + 30);
    expect(g).toBeGreaterThan(b + 30);
    // No land past the island's edge.
    expect(colors[0]).toBeUndefined();
    // Without colors it's the same ground.
    expect(await bakeGround(file, size, 'world-land', 41)).toEqual(ground);
  });
});
