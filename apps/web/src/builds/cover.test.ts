import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COVER_FILE, coverFrame, saveCover } from './cover';

const buildWith = (attempts: string[][]) => {
  const dir = mkdtempSync(join(tmpdir(), 'cover-'));
  attempts.forEach((frames, i) => {
    mkdirSync(join(dir, `attempt-${i + 1}`, 'checkpoints'), { recursive: true });
    for (const f of frames)
      writeFileSync(join(dir, `attempt-${i + 1}`, 'checkpoints', `${f}.png`), f);
  });
  return dir;
};

describe('game covers', () => {
  it('uses the last attempt’s mid-play frame, else its first frame', () => {
    const two = buildWith([['playing'], ['start', 'playing', 'end']]);
    expect(coverFrame(two)).toBe(join(two, 'attempt-2', 'checkpoints', 'playing.png'));
    const start = buildWith([['start']]);
    expect(coverFrame(start)).toBe(join(start, 'attempt-1', 'checkpoints', 'start.png'));
    expect(coverFrame(buildWith([[]]))).toBeUndefined();
    expect(coverFrame(buildWith([]))).toBeUndefined();
    expect(coverFrame(join(tmpdir(), 'no-such-build-dir'))).toBeUndefined();
  });

  it('copies the frame into the bundle as cover.png', () => {
    const out = mkdtempSync(join(tmpdir(), 'cover-out-'));
    expect(saveCover(buildWith([['playing']]), out)).toBe(true);
    expect(readFileSync(join(out, COVER_FILE), 'utf8')).toBe('playing');
    const empty = mkdtempSync(join(tmpdir(), 'cover-none-'));
    expect(saveCover(buildWith([]), empty)).toBe(false);
    expect(existsSync(join(empty, COVER_FILE))).toBe(false);
  });
});
