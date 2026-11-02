/**
 * Audio pipeline: turns source WAV files (e.g. Sonniss GDC packs in assets-source/sonniss/)
 * into web-friendly files with even loudness, keeping each pack's license with the output.
 *
 * For every selected WAV it writes `<name>.ogg` (Vorbis) and `<name>.m4a` (AAC, the fallback
 * for Safari), loudness-normalized to TARGET_LUFS, plus an `audio-index.json` describing them.
 * Uses the system `ffmpeg` / `ffprobe` (no npm dependency).
 */
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, extname, join, relative } from 'node:path';

/** Target loudness (EBU R128 integrated), true-peak ceiling and loudness range. */
export const TARGET_LUFS = -16;
const LOUDNORM = `loudnorm=I=${TARGET_LUFS}:TP=-1.5:LRA=11`;

export interface AudioEntry {
  /** Kebab-case name, e.g. `explosion-big-01`. */
  name: string;
  ogg: string;
  m4a: string;
  durationSeconds: number;
  /** Path of the source WAV, relative to the input folder. */
  source: string;
}

export interface AudioResult {
  entries: AudioEntry[];
  licenses: string[];
}

/** True if ffmpeg and ffprobe can be run. */
export function hasFfmpeg(): boolean {
  return ['ffmpeg', 'ffprobe'].every((bin) => spawnSync(bin, ['-version']).status === 0);
}

/** `Explosion Big 01.wav` → `explosion-big-01`. */
export function audioName(file: string): string {
  return (
    basename(file, extname(file))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'sound'
  );
}

/** License-like files that must travel with the audio. */
export function isLicenseFile(file: string): boolean {
  return (
    /(licen[cs]e|terms|eula|readme|copying)/i.test(basename(file)) &&
    /^(\.txt|\.pdf|\.md|\.rtf|\.html?|)$/i.test(extname(file))
  );
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/** Reads a selection list: one path per line (relative to the input folder), `#` comments. */
export function readSelection(file: string): string[] {
  return readFileSync(file, 'utf8')
    .split('\n')
    .map((line) => line.replace(/#.*/, '').trim())
    .filter(Boolean);
}

function run(bin: string, args: string[]): string {
  const result = spawnSync(bin, args, { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`${bin} failed (${String(result.status)}): ${result.stderr.slice(-500)}`);
  }
  return result.stdout;
}

export function durationOf(file: string): number {
  const out = run('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'csv=p=0',
    file,
  ]);
  return Math.round(Number.parseFloat(out) * 1000) / 1000;
}

/**
 * Converts the WAVs in `inDir` (all, or only those listed in `selection`) into `outDir`, and
 * copies license files found in `inDir`. Throws if a selected file is missing.
 */
export function convertAudio(
  inDir: string,
  outDir: string,
  selection?: readonly string[],
): AudioResult {
  if (!existsSync(inDir)) throw new Error(`Input folder not found: ${inDir}`);
  const all = walk(inDir);
  const wavs = selection
    ? selection.map((rel) => {
        const path = join(inDir, rel);
        if (!existsSync(path)) throw new Error(`Selected file not found: ${rel}`);
        return path;
      })
    : all.filter((f) => /\.wav$/i.test(f));
  mkdirSync(outDir, { recursive: true });

  const used = new Set<string>();
  const entries = wavs.sort().map((wav) => {
    let name = audioName(wav);
    for (let n = 2; used.has(name); n++) name = `${audioName(wav)}-${n}`;
    used.add(name);
    const ogg = `${name}.ogg`;
    const m4a = `${name}.m4a`;
    const common = ['-y', '-v', 'error', '-i', wav, '-af', LOUDNORM, '-ar', '44100', '-vn'];
    run('ffmpeg', [...common, '-c:a', 'libvorbis', '-q:a', '4', join(outDir, ogg)]);
    run('ffmpeg', [...common, '-c:a', 'aac', '-b:a', '96k', join(outDir, m4a)]);
    return {
      name,
      ogg,
      m4a,
      durationSeconds: durationOf(join(outDir, ogg)),
      source: relative(inDir, wav),
    };
  });

  const licenses = all.filter(isLicenseFile).map((file) => {
    const rel = relative(inDir, file);
    mkdirSync(dirname(join(outDir, rel)), { recursive: true });
    copyFileSync(file, join(outDir, rel));
    return rel;
  });

  writeFileSync(
    join(outDir, 'audio-index.json'),
    `${JSON.stringify({ targetLufs: TARGET_LUFS, entries, licenses }, null, 2)}\n`,
  );
  return { entries, licenses };
}

/** Integrated loudness of a file in LUFS (for tests and checks). */
export function measureLufs(file: string): number {
  const result = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', file, '-af', 'ebur128', '-f', 'null', '-'],
    {
      encoding: 'utf8',
    },
  );
  const match =
    /I:\s+(-?[\d.]+) LUFS\s*\n\s*Threshold/.exec(result.stderr) ??
    /I:\s+(-?[\d.]+) LUFS/.exec(result.stderr.split('Summary:')[1] ?? '');
  if (!match) throw new Error('Could not measure loudness.');
  return Number.parseFloat(match[1]!);
}
