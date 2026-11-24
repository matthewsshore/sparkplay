/**
 * `pnpm look-gallery [--only day,night]`: one fixed scene (the hill-3d reference game) drawn
 * under every kind of light the look module has (`LOOK_LIGHTS`: day, golden, night, underwater,
 * space, indoor), saved as screenshots in `benchmark/look-gallery/` with a page to compare them.
 * Run after changing a recipe or an effect (`packages/sdk/src/three/world-look*.ts`), so a change
 * to one look shows next to all the others. Headless Chromium draws without a GPU, so the glow
 * and reflections (GPU only) don't show here. Free.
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
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { createRequire } from 'node:module';

const root = join(import.meta.dirname, '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { only: { type: 'string' } },
});
const { LOOK_LIGHTS } = (await import(join(root, 'packages/spec/dist/index.js'))) as {
  LOOK_LIGHTS: readonly string[];
};
const lights = values.only ? values.only.split(',') : [...LOOK_LIGHTS];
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
await browser.close();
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
