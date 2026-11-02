import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  audioName,
  convertAudio,
  hasFfmpeg,
  isLicenseFile,
  measureLufs,
  TARGET_LUFS,
} from './lib/audio.ts';

describe('audio naming and licenses', () => {
  it('makes kebab-case names', () => {
    expect(audioName('Explosion Big 01.wav')).toBe('explosion-big-01');
    expect(audioName('UI_Click (soft).WAV')).toBe('ui-click-soft');
  });
  it('spots license files', () => {
    expect(isLicenseFile('pack/LICENSE.txt')).toBe(true);
    expect(isLicenseFile('pack/Sonniss License Agreement.pdf')).toBe(true);
    expect(isLicenseFile('pack/boom.wav')).toBe(false);
  });
});

describe.runIf(hasFfmpeg())('convertAudio (with ffmpeg)', () => {
  const root = mkdtempSync(join(tmpdir(), 'spark-audio-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  const inDir = join(root, 'in');
  mkdirSync(join(inDir, 'sub'), { recursive: true });
  // A quiet and a loud test tone, plus a license file.
  for (const [file, volume] of [
    ['Quiet Beep.wav', 0.05],
    ['sub/Loud Beep.wav', 0.9],
  ] as const) {
    spawnSync('ffmpeg', [
      '-y',
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      `sine=frequency=440:duration=2`,
      '-af',
      `volume=${volume}`,
      join(inDir, file),
    ]);
  }
  writeFileSync(join(inDir, 'LICENSE.txt'), 'Test license');

  it('writes OGG + M4A for each WAV, at even loudness, with the license and an index', () => {
    const outDir = join(root, 'out');
    const result = convertAudio(inDir, outDir);
    expect(result.entries.map((e) => e.name).sort()).toEqual(['loud-beep', 'quiet-beep']);
    for (const e of result.entries) {
      expect(existsSync(join(outDir, e.ogg))).toBe(true);
      expect(existsSync(join(outDir, e.m4a))).toBe(true);
      expect(e.durationSeconds).toBeGreaterThan(1.9);
      expect(Math.abs(measureLufs(join(outDir, e.ogg)) - TARGET_LUFS)).toBeLessThan(2);
    }
    expect(readFileSync(join(outDir, 'LICENSE.txt'), 'utf8')).toBe('Test license');
    const index = JSON.parse(readFileSync(join(outDir, 'audio-index.json'), 'utf8')) as {
      licenses: string[];
    };
    expect(index.licenses).toEqual(['LICENSE.txt']);
  }, 60_000);

  it('converts only the selected files, and reports missing ones', () => {
    const result = convertAudio(inDir, join(root, 'some'), ['sub/Loud Beep.wav']);
    expect(result.entries.map((e) => e.name)).toEqual(['loud-beep']);
    expect(() => convertAudio(inDir, join(root, 'bad'), ['nope.wav'])).toThrow(
      /Selected file not found: nope\.wav/,
    );
  }, 60_000);
});
