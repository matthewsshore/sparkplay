import { Document } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import { copyAnimation, shrink, triangleCount } from './lib/shrink.ts';

/** A finely divided square (2·n² triangles) on a node named "Body", and a bone named "Hip". */
function character(n: number) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const positions: number[] = [];
  const indices: number[] = [];
  for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) positions.push(x / n, y / n, 0);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * (n + 1) + x;
      indices.push(i, i + 1, i + n + 1, i + 1, i + n + 2, i + n + 1);
    }
  const prim = doc
    .createPrimitive()
    .setAttribute(
      'POSITION',
      doc.createAccessor().setType('VEC3').setArray(new Float32Array(positions)).setBuffer(buffer),
    )
    .setIndices(
      doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(indices)).setBuffer(buffer),
    );
  const hip = doc.createNode('Hip');
  const body = doc.createNode('Body').setMesh(doc.createMesh().addPrimitive(prim)).addChild(hip);
  doc.createScene().addChild(body);
  return { doc, hip, buffer };
}

/** A one-channel animation of the "Hip" bone. */
function animated(name: string) {
  const { doc, hip, buffer } = character(1);
  const sampler = doc
    .createAnimationSampler()
    .setInput(
      doc
        .createAccessor()
        .setType('SCALAR')
        .setArray(new Float32Array([0, 1]))
        .setBuffer(buffer),
    )
    .setOutput(
      doc
        .createAccessor()
        .setType('VEC3')
        .setArray(new Float32Array([0, 0, 0, 0, 1, 0]))
        .setBuffer(buffer),
    );
  doc
    .createAnimation(name)
    .addSampler(sampler)
    .addChannel(
      doc
        .createAnimationChannel()
        .setTargetNode(hip)
        .setTargetPath('translation')
        .setSampler(sampler),
    );
  return doc;
}

describe('shrinking generated characters', () => {
  it('counts triangles', () => {
    expect(triangleCount(character(10).doc)).toBe(200);
  });

  it("puts another file's animation on this character's bones, matched by name", () => {
    const { doc } = character(2);
    copyAnimation(doc, animated('walk'), 'walk');
    const [walk] = doc.getRoot().listAnimations();
    expect(walk?.getName()).toBe('walk');
    const channel = walk!.listChannels()[0]!;
    expect(channel.getTargetNode()?.getName()).toBe('Hip');
    // It's this file's own bone, not a copy dragged in from the other file.
    expect(
      doc
        .getRoot()
        .listNodes()
        .filter((n) => n.getName() === 'Hip'),
    ).toHaveLength(1);
    expect(Array.from(channel.getSampler()!.getOutput()!.getArray()!)).toEqual([0, 0, 0, 0, 1, 0]);
  });

  it('cuts the triangles to about the number asked for and keeps the animations', async () => {
    const doc = animated('idle');
    const big = character(60).doc; // 7,200 triangles
    copyAnimation(big, doc, 'idle');
    await shrink(big, { triangles: 500 });
    expect(triangleCount(big)).toBeLessThanOrEqual(600);
    expect(triangleCount(big)).toBeGreaterThan(0);
    expect(
      big
        .getRoot()
        .listAnimations()
        .map((a) => a.getName()),
    ).toEqual(['idle']);
  });
});
