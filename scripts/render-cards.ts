/**
 * `pnpm cards`: renders the 3D models on Pixel's guided cards (`packages/pixel/src/guided.ts` for
 * games and `world-cards.ts` for worlds, every `model:<pack>/<id>` picture; `generated` is
 * `assets/generated/models`) to small transparent PNGs in `apps/web/public/cards/`, so
 * the card shows the same hero or thing the game will. Headless Chromium and three.js; no image
 * model. Run again after changing the cards.
 */
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderModels } from './lib/render-models.ts';

const root = join(import.meta.dirname, '..');
const out = join(root, 'apps/web/public/cards');

const source = ['guided.ts', 'world-cards.ts']
  .map((f) => readFileSync(join(root, 'packages/pixel/src', f), 'utf8'))
  .join('\n');
/** Models that face away from the camera, turned around (radians). */
const TURN: Record<string, number> = {
  'kenney-space/astronaut-a': Math.PI,
  'kenney-space/craft-speeder-a': Math.PI / 2,
  'kenney-space/alien': Math.PI,
};
const pictures = [
  ...new Set(
    [...source.matchAll(/model[:(]'?([a-z0-9-]+)\/([a-z0-9-]+)'/g)].map((m) => `${m[1]}/${m[2]}`),
  ),
];

mkdirSync(out, { recursive: true });
// Pictures of cards that are gone.
const keep = new Set(pictures.map((p) => `${p.replace('/', '--')}.png`));
for (const f of readdirSync(out)) if (f.endsWith('.png') && !keep.has(f)) unlinkSync(join(out, f));
const images = await renderModels(
  pictures.map((picture) => {
    const [pack, id] = picture.split('/') as [string, string];
    const url =
      pack === 'generated'
        ? `/assets/generated/models/${id}.glb`
        : `/assets/packs/${pack}/models/${id}.glb`;
    return { url, turn: TURN[picture] ?? 0 };
  }),
);
pictures.forEach((picture, i) => {
  writeFileSync(join(out, `${picture.replace('/', '--')}.png`), images[i]!);
  console.log(`rendered ${picture}`);
});
