/**
 * `pnpm world-looks [--only reef,forest] [--sky]`: the ready worlds' looks, made once with the same
 * pipeline as a kid's own world (PLANNING.md, 2026-11-24). For each ready place (`PLACES` in
 * `packages/pixel/src/guided.ts`) OpenAI draws a picture of the world from its words, then the
 * backdrop and the ground from that picture (`drawWorldArt`). Written to `assets/looks/<place>/`
 * (picture, backdrop and ground JPEGs) with `assets/looks/index.json` (each look's words), which
 * the builder uses for a game in that place (`readyWorldLook`). Things come from the model packs.
 * About $0.19 a world; `--sky` only adds the sky panorama (from the picture already there, about
 * $0.06); `--look` only writes each world's look (its kind of light and colors from the picture's
 * pixels, free). Needs the OpenAI key (`OPENAI_API_KEY`, or a network secret for api.openai.com).
 */
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const root = join(import.meta.dirname, '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    only: { type: 'string' },
    sky: { type: 'boolean', default: false },
    look: { type: 'boolean', default: false },
  },
});

interface Place {
  id: string;
  label: string;
  setting: string;
  names: readonly string[];
  world: string;
}
interface Picture {
  data: string;
}
const { PLACES, WORLD_PLACES } = (await import(join(root, 'packages/pixel/dist/index.js'))) as {
  PLACES: readonly Place[];
  WORLD_PLACES: readonly { id: string; ground: string }[];
};
const { drawWorldArt, SKY_PROMPT, pictureColors } = (await import(
  join(root, 'packages/coder-agent/dist/world-look.js')
)) as {
  SKY_PROMPT: string;
  pictureColors: (picture: Buffer) => Promise<{ sky: string; ground: string }>;
  drawWorldArt: (o: {
    picture: Buffer;
    outDir: string;
    ground?: string;
    draw: (
      prompt: string,
      options?: { from?: { data: string; mimeType: string }[] },
    ) => Promise<Picture>;
  }) => Promise<{ backdrop: string; ground: string }>;
};
const { openaiImage } = (await import(join(root, 'packages/model/dist/model.js'))) as {
  openaiImage: (
    prompt: string,
    options?: { from?: { data: string; mimeType: string }[]; size?: '1536x1024' },
  ) => Promise<Picture>;
};

const out = join(root, 'assets', 'looks');
const indexFile = join(out, 'index.json');
const index = existsSync(indexFile)
  ? (JSON.parse(readFileSync(indexFile, 'utf8')) as {
      id: string;
      words: string[];
      look?: { light: string; colors: { grass: string }; glowing: string[] };
    }[])
  : [];
/** The kind of light of each ready place (the rest are day). */
const LIGHT: Record<string, string> = {
  space: 'space',
  'space-station': 'space',
  reef: 'underwater',
};
const only = values.only?.split(',');
// Each look's words are the phrases that name its place (`names` on the place card), kept in
// step on every run (free), so a changed card never leaves the builder matching on old words.
for (const entry of index) {
  const place = PLACES.find((p) => p.id === entry.id);
  if (place) entry.words = [...place.names];
}
writeFileSync(indexFile, `${JSON.stringify(index, null, 2)}\n`);

for (const place of PLACES.filter((p) => !only || only.includes(p.id))) {
  const dir = join(out, place.id);
  if (values.look) {
    const colors = await pictureColors(readFileSync(join(dir, 'picture.jpg')));
    const entry = index.find((e) => e.id === place.id);
    if (entry) {
      entry.look = {
        light: LIGHT[place.id] ?? 'day',
        colors: { grass: colors.ground },
        glowing: [],
      };
      writeFileSync(indexFile, `${JSON.stringify(index, null, 2)}\n`);
    }
    console.log(`${place.id}: look ${entry?.look?.light ?? '-'}`);
    continue;
  }
  if (values.sky) {
    // Only the sky panorama, from the picture already there.
    const from = readFileSync(join(dir, 'picture.jpg'));
    const png = await sharp(from).png().toBuffer();
    const sky = await openaiImage(SKY_PROMPT, {
      from: [{ data: png.toString('base64'), mimeType: 'image/png' }],
      size: '1536x1024',
    });
    await sharp(Buffer.from(sky.data, 'base64'))
      .resize(1536)
      .jpeg({ quality: 82 })
      .toFile(join(dir, 'sky.jpg'));
    console.log(`${place.id}: sky`);
    continue;
  }
  mkdirSync(dir, { recursive: true });
  const prompt = `A screenshot of a cozy 3D video game for kids, smooth rounded stylized models like an animated film, bright clear colors: ${place.setting}. A wide view with lots to explore, an original design, no characters, no text.`;
  const picture = Buffer.from((await openaiImage(prompt)).data, 'base64');
  await sharp(picture).resize(768).jpeg({ quality: 82 }).toFile(join(dir, 'picture.jpg'));
  // The ground drawn as the world's own ground (the picture alone can mislead: snow drawn as sand).
  const ground = WORLD_PLACES.find((w) => w.id === place.world)?.ground;
  const art = await drawWorldArt({
    picture,
    outDir: dir,
    draw: openaiImage,
    ...(ground && { ground }),
  });
  const entry = {
    id: place.id,
    words: [...place.names],
  };
  const at = index.findIndex((e) => e.id === place.id);
  if (at >= 0) index[at] = entry;
  else index.push(entry);
  writeFileSync(indexFile, `${JSON.stringify(index, null, 2)}\n`);
  console.log(`${place.id}: ${art.backdrop}, ${art.ground}`);
}
