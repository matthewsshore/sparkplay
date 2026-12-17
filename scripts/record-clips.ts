/**
 * `pnpm clips [--only jump,collect] [--game <dir>]`: the looping clips on the journey's galleries
 * ("What kind of game?", "How do you win?"): a short clip of a game being played for each choice,
 * recorded from the reference games by the QA bot (`recordClip` in `packages/qa`) into
 * `apps/web/public/clips/<id>.webp`. Run again whenever the games get better, or point a clip at
 * a better game with `--game` (one clip, with `--only`). Free; needs the games built
 * (`pnpm build`).
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const root = join(import.meta.dirname, '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { only: { type: 'string' }, game: { type: 'string' } },
});
const { recordClip } = (await import(join(root, 'packages/qa/dist/index.js'))) as {
  recordClip: (
    gameDir: string,
    options?: { skip?: number; seconds?: number; fps?: number; width?: number },
  ) => Promise<Buffer[]>;
};

/** Each gallery choice's clip: the game it's recorded from, and when. */
export const CLIPS: { id: string; game: string; skip?: number; seconds?: number }[] = [
  // What kind of game? (the kind cards' ids)
  { id: 'jump', game: 'meadow-3d' },
  { id: 'run', game: 'robo-rush' },
  { id: 'fly', game: 'dragon-star-dash' },
  { id: 'explore', game: 'hill-3d' },
  // How do you win? (the goal cards' ids)
  { id: 'collect-star', game: 'hill-3d', skip: 3 },
  { id: 'reach-flag', game: 'fox-forest', skip: 2 },
  { id: 'survive', game: 'cat-vs-broccoli', skip: 2 },
  { id: 'just-play', game: 'pup-park-3d', skip: 3 },
];

const FPS = 10;
const only = values.only?.split(',');
const outDir = join(root, 'apps/web/public/clips');
mkdirSync(outDir, { recursive: true });
for (const clip of CLIPS.filter((c) => !only || only.includes(c.id))) {
  const game = values.game ?? join(root, 'games/reference', clip.game);
  const frames = await recordClip(game, {
    skip: clip.skip ?? 1,
    seconds: clip.seconds ?? 3,
    fps: FPS,
    width: 320,
  });
  if (frames.length === 0) {
    console.error(`${clip.id}: no pictures from ${game}.`);
    process.exitCode = 1;
    continue;
  }
  const file = join(outDir, `${clip.id}.webp`);
  await sharp(frames, { join: { animated: true } })
    .webp({ loop: 0, delay: Math.round(1000 / FPS), quality: 70 })
    .toFile(file);
  console.log(`${clip.id}: ${frames.length} pictures from ${clip.game} -> ${file}`);
}
