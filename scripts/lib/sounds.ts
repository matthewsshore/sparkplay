/**
 * Builds the sound library in `assets/sounds/` that built games get their sounds from:
 *
 * - `sfx/<id>.m4a`: the sound effects listed in `catalog.json`, converted from the Kenney packs
 *   (mono AAC, peaks evened out at -4 dBFS so no effect is much louder than another);
 * - `music/<mood>.m4a`: the loops from `music.ts`, at the same loudness as the rest of
 *   Sparkplay's audio (TARGET_LUFS);
 * - `licenses/`: each Kenney pack's license, and one for the music.
 *
 * Uses the system ffmpeg (no npm dependency). Built games never run this: the files are
 * committed and the coder agent copies the ones a game needs.
 */
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { measureLufs, TARGET_LUFS } from './audio.ts';
import { MOODS, renderMusic, wavBytes } from './music.ts';

export interface SoundCatalog {
  name: string;
  note?: string;
  sounds: {
    id: string;
    /** License folder name, e.g. `kenney-digital-audio`. */
    pack: string;
    /** Source file, relative to the folder holding the Kenney packs. */
    source: string;
    roles: string[];
    words: string[];
  }[];
  music: { id: string; mood: string; words: string[] }[];
}

export const MUSIC_LICENSE = `Sparkplay music

The music loops in this folder were written by code made for Sparkplay (scripts/lib/music.ts):
no samples or recordings of anyone else's music are used. They may be used freely in games
made with Sparkplay.
`;

function run(bin: string, args: string[]): string {
  const result = spawnSync(bin, args, { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`${bin} failed: ${result.stderr || result.stdout}`);
  return `${result.stdout}${result.stderr}`;
}

/** The loudest sample of a file, in dBFS. */
export function peakDb(file: string): number {
  const out = run('ffmpeg', ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-']);
  const match = /max_volume:\s*(-?[\d.]+) dB/.exec(out);
  if (!match) throw new Error(`No peak level for ${file}`);
  return Number(match[1]);
}

export function readCatalog(dir: string): SoundCatalog {
  return JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8')) as SoundCatalog;
}

/** Converts the catalog's sound effects from `packsDir` and copies the packs' licenses. */
export function buildSfx(packsDir: string, outDir: string): number {
  const catalog = readCatalog(outDir);
  mkdirSync(join(outDir, 'sfx'), { recursive: true });
  mkdirSync(join(outDir, 'licenses'), { recursive: true });
  const licenses = new Map<string, string>();
  const tmp = mkdtempSync(join(tmpdir(), 'spark-sfx-'));
  try {
    for (const sound of catalog.sounds) {
      const source = join(packsDir, sound.source);
      if (!existsSync(source)) throw new Error(`Missing source for "${sound.id}": ${sound.source}`);
      // Mono first, then measure: mixing the channels changes the peak.
      const mono = join(tmp, `${sound.id}.wav`);
      run('ffmpeg', ['-y', '-v', 'error', '-i', source, '-ac', '1', '-ar', '44100', mono]);
      const out = join(outDir, 'sfx', `${sound.id}.m4a`);
      let gain = -4 - peakDb(mono);
      // AAC can overshoot sharp clicks by a few dB: measure the result and correct.
      for (let pass = 0; pass < 3; pass++) {
        run('ffmpeg', [
          '-y',
          '-v',
          'error',
          '-i',
          mono,
          '-af',
          `volume=${gain.toFixed(2)}dB`,
          '-c:a',
          'aac',
          '-b:a',
          '96k',
          out,
        ]);
        const over = peakDb(out) + 4;
        if (over < 0.5) break;
        gain -= over;
      }
      licenses.set(sound.pack, join(packsDir, sound.source.split('/')[0]!, 'License.txt'));
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  for (const [pack, file] of licenses) {
    if (!existsSync(file)) throw new Error(`No license file for ${pack}: ${file}`);
    copyFileSync(file, join(outDir, 'licenses', `${pack}.txt`));
  }
  return catalog.sounds.length;
}

/** Renders every mood's loop to `music/<mood>.m4a` at TARGET_LUFS. */
export function buildMusic(outDir: string): number {
  mkdirSync(join(outDir, 'music'), { recursive: true });
  mkdirSync(join(outDir, 'licenses'), { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), 'spark-music-'));
  try {
    for (const mood of MOODS) {
      const wav = join(tmp, `${mood}.wav`);
      writeFileSync(wav, wavBytes(renderMusic(mood).samples));
      // A plain gain (no dynamic loudness filter), so the loop stays seamless.
      const gain = TARGET_LUFS - measureLufs(wav);
      run('ffmpeg', [
        '-y',
        '-v',
        'error',
        '-i',
        wav,
        '-af',
        `volume=${gain.toFixed(2)}dB,alimiter=limit=0.89:level=false`,
        '-c:a',
        'aac',
        '-b:a',
        '80k',
        join(outDir, 'music', `${mood}.m4a`),
      ]);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  writeFileSync(join(outDir, 'licenses', 'sparkplay-music.txt'), MUSIC_LICENSE);
  return MOODS.length;
}
