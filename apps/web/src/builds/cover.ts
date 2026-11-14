/**
 * A game's cover picture: a frame of the game itself, taken by QA while it played the passing
 * build (the `playing` checkpoint, else `start`). The builder saves it as `cover.png` in the
 * bundle; the game's page and the games list show it instead of the drawn placeholder.
 */
import { copyFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const COVER_FILE = 'cover.png';

/**
 * The best QA frame for a cover in a build folder (`<root>/.builds/<id>`): the last attempt's
 * (the one that passed) mid-play frame, else its first frame.
 */
export function coverFrame(buildDir: string): string | undefined {
  if (!existsSync(buildDir)) return undefined;
  const last = readdirSync(buildDir)
    .map((name) => /^attempt-(\d+)$/.exec(name))
    .filter((m): m is RegExpExecArray => m !== null)
    .sort((a, b) => Number(b[1]) - Number(a[1]))[0];
  if (!last) return undefined;
  return ['playing', 'start']
    .map((name) => join(buildDir, last[0], 'checkpoints', `${name}.png`))
    .find((file) => existsSync(file));
}

/** Copies the cover frame into a production build folder; false if there was none. */
export function saveCover(buildDir: string, outDir: string): boolean {
  const frame = coverFrame(buildDir);
  if (!frame) return false;
  copyFileSync(frame, join(outDir, COVER_FILE));
  return true;
}
