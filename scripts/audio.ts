/**
 * `pnpm audio --in <folder> --out <folder> [--select <list.txt>]`
 *
 * Converts WAVs (e.g. a Sonniss pack in assets-source/sonniss/<pack>) to loudness-normalized
 * OGG + M4A, copies the pack's license files, and writes audio-index.json. Needs ffmpeg.
 */
import { parseArgs } from 'node:util';
import { convertAudio, hasFfmpeg, readSelection } from './lib/audio.ts';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { in: { type: 'string' }, out: { type: 'string' }, select: { type: 'string' } },
  strict: true,
});

if (!values.in || !values.out) {
  console.error('Usage: pnpm audio --in <folder> --out <folder> [--select <list.txt>]');
  process.exit(1);
}
if (!hasFfmpeg()) {
  console.error(
    'ffmpeg and ffprobe are needed (e.g. `brew install ffmpeg` or `apt install ffmpeg`).',
  );
  process.exit(1);
}
const result = convertAudio(
  values.in,
  values.out,
  values.select ? readSelection(values.select) : undefined,
);
console.log(
  `Converted ${result.entries.length} sounds and copied ${result.licenses.length} license files to ${values.out}`,
);
