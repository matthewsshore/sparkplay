/**
 * Shrinking generated characters for games (`pnpm shrink`): one file per character with all its
 * animations, far fewer triangles, small WebP textures and compact vertex data, using only glTF
 * extensions three.js reads without a decoder (EXT_texture_webp, KHR_mesh_quantization).
 */
import type { Accessor, Document } from '@gltf-transform/core';
import {
  dedup,
  prune,
  quantize,
  resample,
  simplify,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { keepBackColors, showOpenSides } from './backs.js';

/** The animation names the SDK plays by how a character moves (`clipFor`). */
export const ANIMATIONS = ['idle', 'walk', 'run', 'jump'] as const;

export interface ShrinkOptions {
  /** About how many triangles to keep (default 6,000; Tripo gives ~450,000). */
  triangles?: number;
  /** Largest texture side in pixels (default 512; Tripo gives 2048). */
  texture?: number;
  /** Mend the backs the 3D maker had to guess (`backs.ts`): for pieces, not for land. */
  backs?: boolean;
}

export function triangleCount(doc: Document): number {
  return doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce(
      (n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION')?.getCount() ?? 0) / 3,
      0,
    );
}

/**
 * Copies the animations of another file of the same rig onto this one's bones (matched by
 * name), named `name`. Tripo gives each animation as a whole separate model; one file with
 * every animation is a fifth of the size. Channels whose bone isn't here are left out.
 */
export function copyAnimation(into: Document, from: Document, name: string): void {
  const nodes = new Map(
    into
      .getRoot()
      .listNodes()
      .map((n) => [n.getName(), n]),
  );
  const buffer = into.getRoot().listBuffers()[0] ?? into.createBuffer();
  const copy = (a: Accessor) =>
    into
      .createAccessor()
      .setType(a.getType())
      .setArray(a.getArray()!.slice())
      .setNormalized(a.getNormalized())
      .setBuffer(buffer);
  for (const source of from.getRoot().listAnimations()) {
    const animation = into.createAnimation(name);
    for (const channel of source.listChannels()) {
      const target = nodes.get(channel.getTargetNode()?.getName() ?? '');
      const sampler = channel.getSampler();
      const input = sampler?.getInput();
      const output = sampler?.getOutput();
      const path = channel.getTargetPath();
      if (!target || !sampler || !input || !output || !path) continue;
      const s = into
        .createAnimationSampler()
        .setInput(copy(input))
        .setOutput(copy(output))
        .setInterpolation(sampler.getInterpolation());
      animation
        .addSampler(s)
        .addChannel(
          into.createAnimationChannel().setTargetNode(target).setTargetPath(path).setSampler(s),
        );
    }
  }
}

/** Shrinks a character in place (its animations already copied in). */
export async function shrink(doc: Document, options: ShrinkOptions = {}): Promise<void> {
  const target = options.triangles ?? 6000;
  const size = options.texture ?? 512;
  const before = triangleCount(doc);
  await doc.transform(
    weld(),
    simplify({
      simplifier: MeshoptSimplifier,
      ratio: before > 0 ? Math.min(1, target / before) : 1,
      error: 0.02,
    }),
  );
  if (options.backs) {
    await keepBackColors(doc);
    showOpenSides(doc);
  }
  await doc.transform(
    resample(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 80 }),
    dedup(),
    prune(),
    quantize(),
  );
}
