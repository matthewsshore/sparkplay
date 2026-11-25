/**
 * `pnpm cards`: renders the 3D models on Pixel's guided cards (`packages/pixel/src/guided.ts` for
 * games and `world-cards.ts` for worlds, every `model:<pack>/<id>` picture; `generated` is
 * `assets/generated/models`) to small transparent PNGs in `apps/web/public/cards/`, so
 * the card shows the same hero or thing the game will. Each ready world (`WORLD_PLACES`, the
 * `world:<id>` pictures on the place cards) is built and pictured with the world player into
 * `world--<id>.jpg`, so the card shows what the kid will get. Headless Chromium and three.js; no
 * image model. Run again after changing the cards.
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
for (const f of readdirSync(out))
  if (f.endsWith('.png') && !f.startsWith('world--') && !keep.has(f)) unlinkSync(join(out, f));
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

// Ready worlds: one picture each from the world player, built from the world's card alone.
// (The root scripts don't depend on the packages, so their exports are typed here.)
interface Pixel {
  WORLD_PLACES: readonly { id: string }[];
  worldWithChanges: (
    answers: { world: { pick: string[] } },
    changes: string[],
  ) => { world: unknown };
}
interface CoderAgent {
  pictureWorld: (
    world: unknown,
    options: {
      workDir: string;
      outDir: string;
      prefix: string;
      count: number;
      width: number;
      height: number;
      jpeg: boolean;
    },
  ) => Promise<string[]>;
}
const { WORLD_PLACES, worldWithChanges } = (await import(
  join(root, 'packages/pixel/dist/index.js')
)) as Pixel;
const { pictureWorld } = (await import(
  join(root, 'packages/coder-agent/dist/index.js')
)) as CoderAgent;
const work = join(root, 'games/generated/cards');
for (const place of WORLD_PLACES) {
  const { world } = worldWithChanges({ world: { pick: [place.id] } }, []);
  const [file] = await pictureWorld(world, {
    workDir: join(work, place.id),
    outDir: work,
    prefix: place.id,
    count: 1,
    width: 480,
    height: 320,
    jpeg: true,
  });
  if (!file) throw new Error(`No picture of the ${place.id} world.`);
  writeFileSync(join(out, `world--${place.id}.jpg`), readFileSync(file));
  console.log(`pictured world ${place.id}`);
}
