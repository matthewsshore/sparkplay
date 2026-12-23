import { join } from 'node:path';
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { keepBackColors, showOpenSides } from './backs.js';
import { BODY_GREY, CAPE_PALE, CAPE_RED, FacesModel, standIn } from './made-fixture.js';
import { repoRoot } from './manual.js';
import { shrink } from './shrink.js';

type Color = readonly [number, number, number];

/** The colors on a model's faces looking `way` (1 front, -1 back), at the middle of each. */
async function colors(doc: Document, way: 1 | -1) {
  const prim = doc.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
  const texture = prim.getMaterial()!.getBaseColorTexture()!;
  const { data, info } = await sharp(texture.getImage()!)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const [position, uv, index] = [
    prim.getAttribute('POSITION')!,
    prim.getAttribute('TEXCOORD_0')!,
    prim.getIndices()!,
  ];
  const found: { x: number; y: number; z: number; color: Color }[] = [];
  for (let i = 0; i < index.getCount(); i += 3) {
    const ids = [0, 1, 2].map((k) => index.getScalar(i + k));
    const p = ids.map((id) => position.getElement<number[]>(id, []));
    const [a, b, c] = [p[0]!, p[1]!, p[2]!];
    const facing = (b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!);
    if (Math.sign(facing) !== way) continue;
    const mean = (rows: number[][], k: number) => rows.reduce((s, r) => s + r[k]!, 0) / 3;
    const t = ids.map((id) => uv.getElement<number[]>(id, []));
    const at =
      (Math.floor(mean(t, 1) * info.height) * info.width + Math.floor(mean(t, 0) * info.width)) *
      info.channels;
    found.push({
      x: mean(p, 0),
      y: mean(p, 1),
      z: mean(p, 2),
      color: [data[at]!, data[at + 1]!, data[at + 2]!],
    });
  }
  return found;
}
const material = (doc: Document) => doc.getRoot().listMaterials()[0]!;
const near = (a: Color, b: Color, by = 25) => a.every((v, k) => Math.abs(v - b[k]!) <= by);

/** A sheet: a thin box with a front, a back and a body it hangs behind. */
const sheet = (front: Color, back: Color) =>
  new FacesModel()
    .box([0, 0, 0], [0.8, 1, 0.6], BODY_GREY)
    .box([0, 0, -0.4], [1.8, 1, 0.03], front, back)
    .document();

describe('the backs of made models', () => {
  it('a pale cape is painted the red its front shows, where it lies against the body too', async () => {
    const doc = await standIn('caped-toaster');
    const before = (await colors(doc, -1)).filter((c) => c.z < -0.28);
    expect(before.every((c) => near(c.color, CAPE_PALE))).toBe(true);
    expect(await keepBackColors(doc)).toBe(before.length);
    const cape = (await colors(doc, -1)).filter((c) => c.z < -0.28);
    expect(cape).toHaveLength(before.length);
    expect(cape.every((c) => near(c.color, CAPE_RED))).toBe(true);
    // The body behind it, and everything in front, are as they were.
    const body = (await colors(doc, -1)).filter((c) => Math.abs(c.z + 0.25) < 0.001);
    expect(body.length).toBeGreaterThan(0);
    expect(body.every((c) => near(c.color, BODY_GREY, 2))).toBe(true);
    expect(await colors(doc, 1)).toEqual(await colors(await standIn('caped-toaster'), 1));
  });

  it('is part of shrinking a piece, and only when asked', async () => {
    for (const backs of [true, false]) {
      const doc = await standIn('caped-toaster');
      await shrink(doc, { texture: 512, ...(backs && { backs }) });
      const cape = (await colors(doc, -1)).sort((a, b) => a.z - b.z).slice(0, 2);
      expect(cape.every((c) => near(c.color, backs ? CAPE_RED : CAPE_PALE, 40))).toBe(true);
    }
  });

  it("leaves a back that isn't washed out, and a sheet with no strong color of its own", async () => {
    const cases: [Color, Color][] = [
      [CAPE_RED, [30, 60, 170]], // Another color.
      [CAPE_RED, [20, 18, 20]], // Black: burnt, or an outline.
      [
        [245, 245, 245],
        [60, 60, 66],
      ], // A penguin's flipper.
      [[230, 225, 215], CAPE_PALE], // A pale sheet all round.
    ];
    for (const [front, back] of cases)
      expect(await keepBackColors(await sheet(front, back))).toBe(0);
    expect(await keepBackColors(await sheet(CAPE_RED, CAPE_PALE))).toBeGreaterThan(0);
  });

  it("doesn't touch thick things, or run on over the body", async () => {
    // Red in front and pale behind, but a solid block: its back is its own.
    const block = new FacesModel().box([0, 0, 0], [1, 1, 0.6], CAPE_RED, CAPE_PALE);
    expect(await keepBackColors(await block.document())).toBe(0);
    // A small red fin whose pale back goes on smoothly into a big pale body: only the fin's.
    const fin = new FacesModel()
      .face([1, 0, 0], [-0.5, 0, 0], [0, 0.5, 0], CAPE_PALE, 4)
      .face([0.5, 0, 0], [-4, 0, 0], [0, 0.5, 0], CAPE_PALE, 4)
      .face([0.5, 0, 0.03], [0.5, 0, 0], [0, 0.5, 0], CAPE_RED, 4)
      .face([-3.5, 0, 1], [4, 0, 0], [0, 0.5, 0], CAPE_PALE, 4);
    const doc = await fin.document();
    await keepBackColors(doc);
    const back = await colors(doc, -1);
    expect(back.filter((c) => c.x < 0.5).every((c) => near(c.color, CAPE_PALE, 2))).toBe(true);
    expect(back.filter((c) => c.x > 0.5).every((c) => near(c.color, CAPE_RED))).toBe(true);
  });

  it('shows open surfaces from both sides, and leaves closed ones', async () => {
    const open = await standIn('caped-toaster');
    showOpenSides(open);
    expect(material(open).getDoubleSided()).toBe(true);
    const closed = await sheet(CAPE_RED, CAPE_RED);
    showOpenSides(closed);
    expect(material(closed).getDoubleSided()).toBe(false);
  });

  it('leaves real made models as they are when their backs are fine', async () => {
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
    for (const name of ['owl', 'turtle', 'manta-ray', 'starfish']) {
      const doc = await io.read(join(repoRoot, 'assets', 'generated', 'models', `${name}.glb`));
      expect(await keepBackColors(doc), name).toBe(0);
      showOpenSides(doc);
      expect(material(doc).getDoubleSided(), name).toBe(false);
    }
  });
});
