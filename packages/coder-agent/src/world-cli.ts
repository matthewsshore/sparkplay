/**
 * `pnpm world --world <file.json> [--out <folder>] [--dev] [--shots]`: builds a world description into a
 * folder the world player runs (default `games/generated/world-<id>`), then builds it for the
 * browser (`dist/`, and a test build in `dist-test/` with `window.__world`). `--dev` serves it
 * instead. `--shots` then walks it in headless Chromium and saves screenshots to
 * `<folder>/shots/`. Free: no model calls.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { buildWorld } from './world-build.js';
import { worldShots } from './world-shots.js';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    world: { type: 'string' },
    out: { type: 'string' },
    dev: { type: 'boolean', default: false },
    shots: { type: 'boolean', default: false },
  },
});
if (!values.world) {
  console.error('Usage: pnpm world --world <file.json> [--out <folder>] [--dev]');
  process.exit(2);
}
const input = JSON.parse(readFileSync(resolve(values.world), 'utf8')) as { id?: string };
const repoRoot = join(import.meta.dirname, '..', '..', '..');
const out = resolve(values.out ?? join(repoRoot, 'games', 'generated', `world-${input.id ?? 'x'}`));
const built = buildWorld(input, out);
const things = Object.values(built.art);
console.log(
  `${built.world.title}: ${things.filter(Boolean).length} of ${things.length} things have a model; the rest are stand-ins. Folder: ${out}`,
);
const vite = join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js');
if (values.dev) execFileSync('node', [vite], { cwd: out, stdio: 'inherit' });
else {
  execFileSync('node', [vite, 'build', '--logLevel', 'warn'], { cwd: out, stdio: 'inherit' });
  execFileSync(
    'node',
    [vite, 'build', '--mode', 'test', '--outDir', 'dist-test', '--logLevel', 'warn'],
    { cwd: out, stdio: 'inherit' },
  );
  console.log(`Built: ${join(out, 'dist')}`);
  if (values.shots) {
    mkdirSync(join(out, 'shots'), { recursive: true });
    const shots = await worldShots(join(out, 'dist-test'), join(out, 'shots', built.world.id));
    console.log(`Screenshots: ${shots.files.join(', ')}`);
    console.log(`After the walk: ${JSON.stringify(shots.state)}`);
    if (shots.errors.length) {
      console.error(`Page errors:\n${shots.errors.join('\n')}`);
      process.exit(1);
    }
  }
}
