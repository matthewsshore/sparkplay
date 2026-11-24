/**
 * `pnpm shrink [--in <folder>] [--only id,id] [--tris 6000] [--texture 512] [--out <folder>]`:
 * makes generated characters small enough for a kid's game. Tripo gives each character as a
 * model plus one file per animation (`<id>.glb`, `<id>-idle.glb`, `<id>-walk.glb`...), together
 * about 100 MB with ~450,000 triangles and 2048-pixel textures. This writes one `<id>.glb` per
 * character, about 0.5 MB, with every animation in it (idle, walk, run, jump: the names the SDK
 * plays), so games load it like any Kenney model (`packages/coder-agent/src/shrink.ts`).
 *
 * Defaults: `--in` is the latest `benchmark/tripo/<date>/models`, `--out` is
 * `assets/generated/models` (committed; development only until Tripo's paid plan, see its README).
 */
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  ANIMATIONS,
  copyAnimation,
  shrink,
  triangleCount,
} from '../packages/coder-agent/src/shrink.ts';

const root = join(import.meta.dirname, '..');

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    in: { type: 'string' },
    out: { type: 'string', default: join(root, 'assets', 'generated', 'models') },
    only: { type: 'string' },
    tris: { type: 'string', default: '6000' },
    texture: { type: 'string', default: '512' },
  },
});

function latestTripoModels(): string {
  const dir = join(root, 'benchmark', 'tripo');
  const dates = existsSync(dir)
    ? readdirSync(dir)
        .filter((d) => existsSync(join(dir, d, 'models')))
        .sort()
    : [];
  if (!dates.length) {
    console.error('No Tripo models found: run `pnpm tripo` first, or pass --in.');
    process.exit(2);
  }
  return join(dir, dates.at(-1)!, 'models');
}

const inDir = values.in ?? latestTripoModels();
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const animation = new RegExp(`-(${ANIMATIONS.join('|')})$`);
const ids = [
  ...new Set(
    readdirSync(inDir)
      .filter((f) => f.endsWith('.glb'))
      .map((f) => f.replace(/\.glb$/, '').replace(animation, '')),
  ),
].filter((id) => !values.only || values.only.split(',').includes(id));
mkdirSync(values.out, { recursive: true });

const mb = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;
for (const id of ids) {
  const file = (anim?: string) => join(inDir, anim ? `${id}-${anim}.glb` : `${id}.glb`);
  const animated = ANIMATIONS.filter((a) => existsSync(file(a)));
  const sources = [file(), ...animated.map((a) => file(a))].filter((f) => existsSync(f));
  // The first animation's file has the rig; the plain model has none.
  const doc = await io.read(animated[0] ? file(animated[0]) : file());
  const before = triangleCount(doc);
  for (const anim of animated.slice(1)) copyAnimation(doc, await io.read(file(anim)), anim);
  await shrink(doc, { triangles: Number(values.tris), texture: Number(values.texture) });
  const out = join(values.out, `${id}.glb`);
  await io.write(out, doc);
  const size = sources.reduce((n, f) => n + statSync(f).size, 0);
  const clips = doc
    .getRoot()
    .listAnimations()
    .map((a) => a.getName());
  console.log(
    `${id}: ${mb(size)} in ${sources.length} files, ${Math.round(before)} triangles -> ${mb(statSync(out).size)}, ${Math.round(triangleCount(doc))} triangles${clips.length ? `, animations: ${clips.join(' ')}` : ''}`,
  );
}
