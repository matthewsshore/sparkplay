/**
 * `pnpm sounds [--in <folder with the Kenney sound packs>] [--music]`
 *
 * Rebuilds the sound library in `assets/sounds/`: `--in` converts the sound effects listed in
 * `catalog.json` from the unzipped Kenney packs; `--music` renders the music loops. Needs ffmpeg.
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { hasFfmpeg } from './lib/audio.ts';
import { buildMusic, buildSfx } from './lib/sounds.ts';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { in: { type: 'string' }, music: { type: 'boolean' } },
  strict: true,
});
if (!values.in && !values.music) {
  console.error('Usage: pnpm sounds [--in <folder with the Kenney sound packs>] [--music]');
  process.exit(1);
}
if (!hasFfmpeg()) {
  console.error(
    'ffmpeg and ffprobe are needed (e.g. `brew install ffmpeg` or `apt install ffmpeg`).',
  );
  process.exit(1);
}
const out = join(import.meta.dirname, '..', 'assets', 'sounds');
if (values.in) console.log(`Converted ${buildSfx(values.in, out)} sound effects into ${out}/sfx`);
if (values.music) console.log(`Rendered ${buildMusic(out)} music loops into ${out}/music`);
