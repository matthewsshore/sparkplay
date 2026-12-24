/**
 * `pnpm look-gallery [--only day,night]`: one fixed scene (the hill-3d reference game) drawn
 * under every kind of light the look module has (`LOOK_LIGHTS`: day, golden, night, underwater,
 * space, indoor), saved as screenshots in `benchmark/look-gallery/` with a page to compare them.
 * Run after changing a recipe or an effect (`packages/sdk/src/three/world-look*.ts`), so a change
 * to one look shows next to all the others. Headless Chromium draws without a GPU, so the glow
 * and reflections (GPU only) don't show here. Free.
 *
 * `--land` (roadmap D3) lays the same game out on a made-up land model with a pond, a path and a
 * high terrace (`writeFixtureLand` in the coder agent), the way the builder lays a game on a
 * kid's world, and saves `land.png` (the game) and `land-map.png` (from above: water, paths, the
 * hero's start, the pieces and the scenery) to check that scenery keeps off the water and paths,
 * the hero starts on the biggest open land, and nothing is a placeholder shape.
 *
 * `--dressed` draws reference games in the ready worlds' looks, the way the builder dresses them
 * and as a device with a GPU draws them: the side-view game (meadow-3d) in the forest, the jungle
 * and the snow with their backdrop kits (are the trees a leafy green?), and the walk-around park
 * with a pond, a river and a path the coder drew, on a flat floor and on a shaped ground (are they low
 * patches, not tall boxes?). Saves `dressed-*.png` and `DRESSED.md`.
 *
 * `--worlds [--only beach,castle]` puts a walk-around game (pup-park-3d on a flat floor) in each
 * ready world and saves it beside the world's picture (`world-<place>.jpg`: the picture, the game at
 * its start, the game after walking ahead) with `WORLDS.md`: does the built world have the
 * picture's land, water, path and things? Also how far the frame's colors are from the picture's
 * (`colorDistance`), a free stand-in for part of the paid picture-match judge. `--plain` leaves
 * the picture's land out, as games were built before 2026-12-24.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, relative } from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { parseArgs, promisify } from 'node:util';
import { createRequire } from 'node:module';

const root = join(import.meta.dirname, '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    only: { type: 'string' },
    land: { type: 'boolean' },
    dressed: { type: 'boolean' },
    worlds: { type: 'boolean' },
    plain: { type: 'boolean' },
  },
});
const { LOOK_LIGHTS } = (await import(join(root, 'packages/spec/dist/index.js'))) as {
  LOOK_LIGHTS: readonly string[];
};
const lights =
  values.land || values.dressed || values.worlds
    ? []
    : values.only
      ? values.only.split(',')
      : [...LOOK_LIGHTS];
const source = join(root, 'games/reference/hill-3d');
const work = join(root, 'games/generated');
const out = join(root, 'benchmark/look-gallery');
mkdirSync(out, { recursive: true });

const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.m4a': 'audio/mp4',
};
/** The few Playwright calls used here (root scripts can't see the QA package's types). */
interface Page {
  goto(url: string): Promise<unknown>;
  waitForSelector(selector: string, options?: { timeout: number }): Promise<unknown>;
  waitForTimeout(ms: number): Promise<void>;
  keyboard: { down(key: string): Promise<void>; up(key: string): Promise<void> };
  screenshot(options: { path: string }): Promise<unknown>;
  evaluate<T>(script: string): Promise<T>;
  close(): Promise<void>;
}
interface Browser {
  newPage(options: { viewport: { width: number; height: number } }): Promise<Page>;
  close(): Promise<void>;
}
const { chromium } = createRequire(join(root, 'packages/qa/package.json'))('playwright') as {
  chromium: { launch(): Promise<Browser> };
};
const browser = await chromium.launch();
for (const light of lights) {
  // Three folders deep, like a reference game (its tsconfig extends ../../../tsconfig.base.json).
  const dir = join(work, `.look-gallery-${light}`);
  rmSync(dir, { recursive: true, force: true });
  cpSync(source, dir, {
    recursive: true,
    filter: (f) => !/node_modules|dist|\.qa/.test(relative(source, f)),
  });
  mkdirSync(join(dir, 'node_modules', '@sparkplay'), { recursive: true });
  symlinkSync(
    relative(join(dir, 'node_modules', '@sparkplay'), join(root, 'packages/sdk')),
    join(dir, 'node_modules', '@sparkplay', 'sdk'),
  );
  const manifestFile = join(dir, 'src/manifest.json');
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as {
    display?: Record<string, unknown>;
  };
  manifest.display = { ...manifest.display, look: { light } };
  delete manifest.display.mood;
  writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
  execFileSync(join(source, 'node_modules/.bin/vite'), ['build', '--logLevel', 'error'], {
    cwd: dir,
    stdio: 'inherit',
  });
  const dist = join(dir, 'dist');
  const server = createServer((req, res) => {
    const path = join(dist, decodeURIComponent((req.url ?? '/').split('?')[0]!));
    const file = existsSync(path) && !path.endsWith('/') ? path : join(dist, 'index.html');
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  await new Promise<void>((done) => server.listen(0, done));
  const port = (server.address() as { port: number }).port;
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`http://localhost:${port}/`);
  await page.waitForSelector('canvas', { timeout: 60_000 });
  await page.waitForTimeout(4000);
  // Walk up the ramp a little, so the hill and the hero are in view.
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(1500);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, `${light}.png`) });
  await page.close();
  server.close();
  rmSync(dir, { recursive: true, force: true });
  console.log(`${light}: benchmark/look-gallery/${light}.png`);
}
if (values.land) await landGallery();
if (values.dressed) await dressedGallery();
if (values.worlds) await worldsGallery();
await browser.close();
if (!values.land && !values.dressed && !values.worlds)
  writeFileSync(
    join(out, 'README.md'),
    [
      '# Look gallery',
      '',
      'The hill-3d reference game drawn under every kind of light (`pnpm look-gallery`). Headless Chromium draws without a GPU, so the glow and reflections don’t show here.',
      '',
      ...[...LOOK_LIGHTS].map((l) => `## ${l}\n\n![${l}](${l}.png)\n`),
    ].join('\n'),
  );

/** Serves a built game folder on a free port; returns its address and a stop. */
async function serve(dist: string): Promise<{ url: string; stop: () => void }> {
  const server = createServer((req, res) => {
    const path = join(dist, decodeURIComponent((req.url ?? '/').split('?')[0]!));
    const file = existsSync(path) && !path.endsWith('/') ? path : join(dist, 'index.html');
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  await new Promise<void>((done) => server.listen(0, done));
  const port = (server.address() as { port: number }).port;
  return { url: `http://localhost:${port}/`, stop: () => server.close() };
}

/** The coder agent's few exports `--land` uses (root scripts can't see its types). */
interface Spawn {
  entity: string;
  place: string;
  x?: number;
  y?: number;
}
interface LaidManifest {
  assets: Record<string, { kind: string }>;
  entities: Record<
    string,
    { asset?: string; size?: { width: number }; behaviors: { type: string }[] }
  >;
  player: string;
  scenes: {
    spawns: Spawn[];
    ground?: { area?: { x: number; y: number; width: number; height: number } };
  }[];
}
interface Land {
  file: string;
  size: { width: number; height: number };
  ground: {
    heights: { columns: number; rows: number; data: number[] };
    area?: { x: number; y: number; width: number; height: number };
  };
  surface?: { kinds: string[] };
}

/** `--land`: the game laid out on the made-up land, played and drawn from above. */
async function landGallery(): Promise<void> {
  execFileSync('pnpm', ['--silent', '--filter', '@sparkplay/coder-agent...', 'build'], {
    cwd: root,
    stdio: 'inherit',
  });
  const agent = (await import(join(root, 'packages/coder-agent/dist/index.js'))) as {
    writeFixtureLand(dir: string): Promise<string>;
    prepareLand(file: string, options?: { world: 'land' }): Promise<Land>;
    attachModels(
      manifest: unknown,
      gameDir: string,
      dir?: string,
      made?: unknown[],
      generatedDir?: string,
      plainGround?: Set<string>,
      options?: { noShapes: boolean },
    ): Record<string, string>;
    withoutShapes(manifest: LaidManifest, drawn: Set<string>): LaidManifest;
    withGround(manifest: unknown, land: Land, scenery: unknown[]): LaidManifest;
    writeGame(
      manifest: unknown,
      scripts: string | undefined,
      options: { id: string; root: string; land: string },
    ): { dir: string };
  };
  const file = await agent.writeFixtureLand(join(work, '.look-gallery-land-model'));
  const land = await agent.prepareLand(file);
  const manifest = JSON.parse(readFileSync(join(source, 'src/manifest.json'), 'utf8')) as {
    display?: Record<string, unknown>;
    assets: Record<string, unknown>;
    entities: Record<string, unknown>;
    scenes: { spawns: unknown[] }[];
  };
  manifest.display = { ...manifest.display, look: { light: 'day' } };
  delete manifest.display.mood;
  // A danger no model is named for (it gets a plain stand-in) and a pond the coder drew as a
  // danger (the land shows its own water: left out).
  manifest.assets['gumdrop-gremlin'] = { kind: 'enemy' };
  manifest.entities['gumdrop-gremlin'] = {
    asset: 'gumdrop-gremlin',
    behaviors: [{ type: 'patrol', axis: 'x', distance: 200 }],
  };
  manifest.assets.pond = { kind: 'terrain' };
  manifest.entities.pond = { asset: 'pond', behaviors: [{ type: 'solid' }] };
  manifest.scenes[0]!.spawns.push(
    { place: 'at', entity: 'gumdrop-gremlin', x: 400, y: 300 },
    { place: 'at', entity: 'pond', x: 600, y: 400 },
  );
  // The world's things: pack models (light), so they have models here without a 3D maker.
  const scenery = [
    { name: 'tree', size: 'medium', light: true },
    { name: 'bush', size: 'medium', light: true },
    { name: 'mushroom', size: 'small', light: true },
    { name: 'flower', size: 'small', light: true },
    { name: 'gumdrop', size: 'small' },
  ];
  const laid = agent.withGround(manifest, land, scenery);
  const scripts = readFileSync(join(source, 'src/scripts.ts'), 'utf8');
  const { dir } = agent.writeGame(laid, scripts, {
    id: '.look-gallery-land',
    root: work,
    land: file,
  });
  const written = JSON.parse(readFileSync(join(dir, 'src/manifest.json'), 'utf8')) as LaidManifest;
  const pack = JSON.parse(readFileSync(join(dir, 'src/asset-pack.json'), 'utf8')) as Record<
    string,
    string
  >;
  execFileSync(join(source, 'node_modules/.bin/vite'), ['build', '--logLevel', 'error'], {
    cwd: dir,
    stdio: 'inherit',
  });
  const { url, stop } = await serve(join(dir, 'dist'));
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(url);
  await page.waitForSelector('canvas', { timeout: 60_000 });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: join(out, 'land.png') });
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(1500);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, 'land-walk.png') });
  await page.close();
  stop();
  await landMap(land, written, pack, join(out, 'land-map.png'));
  rmSync(dir, { recursive: true, force: true });
  // The land alone (no world around it), where all the scenery stands on the land: the same
  // layout code, so the map shows it keeping off the water and the path.
  const island = await agent.prepareLand(file, { world: 'land' });
  const islandLaid = agent.withGround(manifest, island, scenery);
  const islandDir = join(work, '.look-gallery-land-island');
  const islandPack = agent.attachModels(
    islandLaid,
    islandDir,
    undefined,
    [],
    undefined,
    undefined,
    {
      noShapes: true,
    },
  );
  const islandGame = agent.withoutShapes(
    islandLaid,
    new Set([...Object.keys(islandPack), 'world-land']),
  );
  await landMap(island, islandGame, islandPack, join(out, 'land-map-island.png'));
  rmSync(islandDir, { recursive: true, force: true });
  rmSync(join(work, '.look-gallery-land-model'), { recursive: true, force: true });
  // What the layout did, in numbers.
  const drawn = written.scenes[0]!.spawns.filter((s) => written.entities[s.entity]?.asset);
  const shapes = drawn.filter((s) => !pack[written.entities[s.entity]!.asset!]);
  console.log(
    `land: benchmark/look-gallery/land.png, land-walk.png, land-map.png (${drawn.length} drawn, ${shapes.length} placeholder shapes)`,
  );
  writeFileSync(
    join(out, 'LAND.md'),
    [
      '# Look gallery: a game on a land',
      '',
      "The hill-3d game laid out on a made-up land model (`pnpm look-gallery --land`; roadmap D3): an island with a pond, a sandy path and a high terrace at the back left. The map is drawn from above: water blue, the path sand, the terrace grey; the hero's start is the white ring, the pieces yellow (to collect) and red (dangers), the scenery dark green. Scenery keeps off the water and the path, the hero starts on the biggest open dry land, and every drawn piece has a model.",
      '',
      `Drawn things: ${drawn.length}; placeholder shapes: ${shapes.length}.`,
      '',
      '![The game](land.png)',
      '',
      '![Walking](land-walk.png)',
      '',
      '![From above](land-map.png)',
      '',
      'The same game on the land alone (no world around it), where the scenery stands on the land itself:',
      '',
      '![The land alone, from above](land-map-island.png)',
      '',
    ].join('\n'),
  );
}

/** The land from above (its grid), with the laid-out game on it. */
async function landMap(
  land: Land,
  manifest: LaidManifest,
  pack: Record<string, string>,
  file: string,
): Promise<void> {
  const { columns, rows, data } = land.ground.heights;
  const area = land.ground.area ?? { x: 0, y: 0, ...land.size };
  // The land and the ground around it, half a land out on each side.
  const view = {
    x: area.x - area.width / 2,
    y: area.y - area.height / 2,
    width: area.width * 2,
    height: area.height * 2,
  };
  // Map pixels per world pixel: the view 1000 px across.
  const k = 1000 / view.width;
  const width = Math.round(view.width * k);
  const height = Math.round(view.height * k);
  const cellW = (area.width / (columns - 1)) * k;
  const cellH = (area.height / (rows - 1)) * k;
  const px = (x: number) => (x - view.x) * k;
  const py = (y: number) => (y - view.y) * k;
  const fill: Record<string, string> = { water: '#3a7bd5', path: '#d6ba84', ground: '#5aa046' };
  const parts: string[] = [
    `<rect width="${width}" height="${height}" fill="${land.ground.area ? '#3d5a3a' : '#1d2430'}"/>`,
  ];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const i = r * columns + c;
      if (data[i]! < 0) continue;
      const kind = land.surface?.kinds[i] ?? 'ground';
      const color = kind === 'ground' && data[i]! > 200 ? '#8a8a8a' : (fill[kind] ?? '#5aa046');
      const x = px(area.x + (c * area.width) / (columns - 1)) - cellW / 2;
      const y = py(area.y + (r * area.height) / (rows - 1)) - cellH / 2;
      parts.push(
        `<rect x="${x}" y="${y}" width="${cellW + 0.5}" height="${cellH + 0.5}" fill="${color}"/>`,
      );
    }
  for (const s of manifest.scenes[0]!.spawns) {
    if (s.place !== 'at' || s.x === undefined || s.y === undefined) continue;
    const e = manifest.entities[s.entity];
    if (!e?.asset) continue;
    const types = e.behaviors.map((b) => b.type);
    const x = px(s.x);
    const y = py(s.y);
    if (s.entity === manifest.player)
      parts.push(`<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#fff" stroke-width="3"/>`);
    else {
      const color = types.includes('collectible')
        ? '#ffd43b'
        : types.some((t) => t === 'hazard' || t === 'patrol' || t === 'chase')
          ? '#ff4d4f'
          : types.length === 0
            ? '#1f5f2a'
            : '#e599f7';
      const r = Math.max(3, (e.size?.width ?? 48) * k * 0.5);
      // A placeholder shape (no model) would be drawn as a hollow square.
      parts.push(
        pack[e.asset]
          ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#000" stroke-width="1"/>`
          : `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" fill="none" stroke="#f0f" stroke-width="2"/>`,
      );
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${parts.join('')}</svg>`;
  const sharp = createRequire(join(root, 'package.json'))('sharp') as (input: Buffer) => {
    png(): { toFile(path: string): Promise<unknown> };
  };
  await sharp(Buffer.from(svg)).png().toFile(file);
}

/** The parts of a reference game's manifest `--dressed` changes. */
interface DressedManifest {
  display: Record<string, unknown>;
  assets: Record<string, { kind: string; placeholder?: { shape: string; color: string } }>;
  entities: Record<string, unknown>;
  scenes: { ground?: unknown; spawns: Record<string, unknown>[] }[];
}

/** `--dressed`: reference games in the ready worlds' looks, drawn as a device with a GPU does. */
async function dressedGallery(): Promise<void> {
  execFileSync('pnpm', ['--silent', '--filter', '@sparkplay/coder-agent...', 'build'], {
    cwd: root,
    stdio: 'inherit',
  });
  const agent = (await import(join(root, 'packages/coder-agent/dist/index.js'))) as {
    readyWorldLook(spec: unknown): unknown;
    writeGame(
      manifest: unknown,
      scripts: string,
      options: { id: string; root: string; look: unknown },
    ): { dir: string };
  };
  const read = (game: string) => {
    const src = join(root, 'games/reference', game, 'src');
    return {
      manifest: JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8')) as DressedManifest,
      scripts: readFileSync(join(src, 'scripts.ts'), 'utf8'),
    };
  };
  const side = (place: string) => {
    const { manifest, scripts } = read('meadow-3d');
    manifest.display.backdrop = place;
    delete manifest.display.mood;
    return { name: `side-${place}`, place, manifest, scripts };
  };
  /** The park with a pond, a river and a path as pieces, as the coder draws them. */
  const water = (floor: 'flat' | 'hill') => {
    const { manifest, scripts } = read('pup-park-3d');
    delete manifest.display.mood;
    const scene = manifest.scenes[0]!;
    if (floor === 'flat') delete scene.ground;
    else {
      // The hillside in the world's own ground picture (a slot no kit model is named for).
      manifest.assets.zone = { kind: 'terrain' };
      scene.ground = { ...(scene.ground as object), slot: 'zone' };
    }
    const add = (
      id: string,
      color: string,
      size: { width: number; height: number },
      behaviors: unknown[],
      ...at: [number, number][]
    ) => {
      manifest.assets[id] = { kind: 'terrain', placeholder: { shape: 'rect', color } };
      manifest.entities[id] = { asset: id, size, behaviors };
      for (const [x, y] of at) scene.spawns.push({ place: 'at', entity: id, x, y });
    };
    add('duck-pond', '#4dabf7', { width: 180, height: 130 }, [{ type: 'solid' }], [560, 930]);
    add('river', '#339af0', { width: 200, height: 70 }, [], [120, 880]);
    const steps = [1130, 1050, 970, 890, 810, 730].map((y): [number, number] => [360, y]);
    add('garden-path', '#e0c08a', { width: 80, height: 80 }, [], ...steps);
    return { name: `water-${floor}`, place: 'meadow', manifest, scripts };
  };
  const games = [side('forest'), side('jungle'), side('snow'), water('flat'), water('hill')];
  await Promise.all(
    games.map(async ({ name, place, manifest, scripts }) => {
      const look = agent.readyWorldLook({ flavor: { setting: { value: place } } });
      const id = `.look-gallery-dressed-${name}`;
      const { dir } = agent.writeGame(manifest, scripts, { id, root: work, look });
      // A test build: its test API draws a frame the way a device with a GPU does.
      await promisify(execFile)(
        join(source, 'node_modules/.bin/vite'),
        ['build', '--mode', 'test', '--outDir', 'dist-test', '--logLevel', 'error'],
        { cwd: dir },
      );
      const { url, stop } = await serve(join(dir, 'dist-test'));
      const upright = name.startsWith('side');
      const page = await browser.newPage({
        viewport: upright ? { width: 720, height: 1280 } : { width: 1280, height: 720 },
      });
      await page.goto(url);
      await page.waitForSelector('canvas', { timeout: 60_000 });
      await page.waitForTimeout(6000);
      const shot = await page.evaluate<string>('window.__spark.screenshot({ full: true })');
      writeFileSync(
        join(out, `dressed-${name}.png`),
        Buffer.from(shot.split(',').pop()!, 'base64'),
      );
      await page.close();
      stop();
      rmSync(dir, { recursive: true, force: true });
      console.log(`${name}: benchmark/look-gallery/dressed-${name}.png`);
    }),
  );
  writeFileSync(
    join(out, 'DRESSED.md'),
    [
      '# Look gallery: games in the ready worlds',
      '',
      'Reference games dressed in the ready worlds the way the builder does it (`pnpm look-gallery --dressed`), drawn as a device with a GPU draws them. In the side-view ones, check that the trees are a leafy green that fits the world; in the walk-around ones, that the pond, the river and the path are low patches on the ground.',
      '',
      ...games.map(({ name }) => `## ${name}\n\n![${name}](dressed-${name}.png)\n`),
    ].join('\n'),
  );
}

type Sharp = (input: Buffer | string | { create: object }) => {
  resize(width: number, height: number, options?: object): ReturnType<Sharp>;
  composite(layers: { input: Buffer; left: number; top: number }[]): ReturnType<Sharp>;
  removeAlpha(): ReturnType<Sharp>;
  raw(): ReturnType<Sharp>;
  jpeg(options?: object): ReturnType<Sharp>;
  toBuffer(): Promise<Buffer>;
  toFile(path: string): Promise<unknown>;
};

/**
 * How far apart two pictures' colors are, 0 (the same) to 1: each is cut into a top, middle and
 * bottom band, and the bands' color histograms (64 colors) are compared. Where things are within a
 * band doesn't count.
 */
async function colorDistance(
  sharp: Sharp,
  a: string | Buffer,
  b: string | Buffer,
): Promise<number> {
  const bands = async (input: string | Buffer) => {
    const data = await sharp(input).resize(96, 96, { fit: 'fill' }).removeAlpha().raw().toBuffer();
    const out = [0, 1, 2].map(() => new Array<number>(64).fill(0));
    for (let i = 0; i < 96 * 96; i++) {
      const [r, g, bl] = [data[i * 3]!, data[i * 3 + 1]!, data[i * 3 + 2]!];
      out[Math.floor(i / 96 / 32)]![(r >> 6) * 16 + (g >> 6) * 4 + (bl >> 6)]! += 1 / (96 * 32);
    }
    return out;
  };
  const [one, two] = [await bands(a), await bands(b)];
  const apart = one.map((band, i) =>
    band.reduce((sum, share, k) => sum + Math.abs(share - two[i]![k]!) / 2, 0),
  );
  return apart.reduce((sum, d) => sum + d, 0) / 3;
}

/** `--worlds`: a flat walk-around game in each ready world, beside the world's picture. */
async function worldsGallery(): Promise<void> {
  execFileSync('pnpm', ['--silent', '--filter', '@sparkplay/coder-agent...', 'build'], {
    cwd: root,
    stdio: 'inherit',
  });
  const agent = (await import(join(root, 'packages/coder-agent/dist/index.js'))) as {
    readyWorldLook(spec: unknown): { picture: string; look: { layout?: unknown } };
    writeGame(
      manifest: unknown,
      scripts: string,
      options: { id: string; root: string; look: unknown },
    ): { dir: string };
  };
  const sharp = createRequire(join(root, 'package.json'))('sharp') as Sharp;
  const src = join(root, 'games/reference/pup-park-3d/src');
  const scripts = readFileSync(join(src, 'scripts.ts'), 'utf8');
  // The space station is a theme's room, not a picture's land.
  const index = JSON.parse(readFileSync(join(root, 'assets/looks/index.json'), 'utf8')) as {
    id: string;
    words: string[];
    layout?: unknown;
  }[];
  const places = index
    .filter((e) => e.layout && (!values.only || values.only.split(',').includes(e.id)))
    .map((e) => ({ id: e.id, words: e.words[0]! }));
  const rows: { id: string; start: number; walked: number }[] = [];
  const draw = async ({ id: place, words }: { id: string; words: string }) => {
    const manifest = JSON.parse(
      readFileSync(join(src, 'manifest.json'), 'utf8'),
    ) as DressedManifest;
    delete manifest.display.mood;
    delete manifest.scenes[0]!.ground;
    const look = agent.readyWorldLook({ flavor: { setting: { value: words } } });
    if (values.plain) delete look.look.layout;
    const { dir } = agent.writeGame(manifest, scripts, {
      id: `.look-gallery-world-${place}`,
      root: work,
      look,
    });
    await promisify(execFile)(
      join(source, 'node_modules/.bin/vite'),
      ['build', '--mode', 'test', '--outDir', 'dist-test', '--logLevel', 'error'],
      { cwd: dir },
    );
    const { url, stop } = await serve(join(dir, 'dist-test'));
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(url);
    await page.waitForSelector('canvas', { timeout: 60_000 });
    await page.waitForTimeout(4000);
    const shoot = async () =>
      Buffer.from(
        (await page.evaluate<string>('window.__spark.screenshot({ full: true })'))
          .split(',')
          .pop()!,
        'base64',
      );
    const start = await shoot();
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(3000);
    await page.keyboard.up('ArrowUp');
    const walked = await shoot();
    await page.close();
    stop();
    rmSync(dir, { recursive: true, force: true });
    const height = 405;
    const cell = (input: string | Buffer, width: number) =>
      sharp(input).resize(width, height).toBuffer();
    await sharp({
      create: { width: 405 + 2 * 726, height, channels: 3, background: '#ffffff' },
    })
      .composite([
        { input: await cell(look.picture, 405), left: 0, top: 0 },
        { input: await cell(start, 720), left: 411, top: 0 },
        { input: await cell(walked, 720), left: 1137, top: 0 },
      ])
      .jpeg({ quality: 82 })
      .toFile(join(out, `world-${place}${values.plain ? '-plain' : ''}.jpg`));
    const row = {
      id: place,
      start: await colorDistance(sharp, look.picture, start),
      walked: await colorDistance(sharp, look.picture, walked),
    };
    rows.push(row);
    console.log(
      `${place}: colors ${row.start.toFixed(2)} from the picture at the start, ${row.walked.toFixed(2)} after walking`,
    );
  };
  // Three at a time: each builds a game and draws without a GPU.
  const queue = [...places];
  await Promise.all(
    [0, 1, 2].map(async () => {
      for (let next = queue.shift(); next; next = queue.shift()) await draw(next);
    }),
  );
  const mean = (pick: (r: (typeof rows)[number]) => number) =>
    rows.reduce((sum, r) => sum + pick(r), 0) / rows.length;
  console.log(
    `mean: ${mean((r) => r.start).toFixed(3)} at the start, ${mean((r) => r.walked).toFixed(3)} after walking`,
  );
  if (values.plain || values.only) return;
  writeFileSync(
    join(out, 'WORLDS.md'),
    [
      '# Look gallery: walk-around games in the ready worlds',
      '',
      "The same flat walk-around game (pup-park-3d) built in each ready world (`pnpm look-gallery --worlds`), drawn as a device with a GPU draws it. Left: the world's picture. Middle: the game at its start. Right: after walking ahead. Check that the land, the water, the path and the picture's things are where the picture has them.",
      '',
      'What changed and what is still missing: `benchmark/results/picture-land-2026-12-24/`.',
      '',
      ...places.map(({ id }) => `## ${id}\n\n![${id}](world-${id}.jpg)\n`),
    ].join('\n'),
  );
}
