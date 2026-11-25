/**
 * The dev picture provider for picture rounds (`@sparkplay/pixel` pictures.ts): instead of an
 * image model, it builds the world the cards describe and pictures it with the world player in
 * headless Chromium, from a few framed views (behind you, across the main square, high over the
 * land). No image key or model calls, so the whole world journey works in dev and tests; the
 * pictures are what the world will really look like, not what an image model imagines.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import type { World } from '@sparkplay/spec';
import { buildWorld } from './world-build.js';

const repoRoot = join(import.meta.dirname, '..', '..', '..');

interface Page {
  goto(url: string): Promise<unknown>;
  waitForFunction(fn: () => boolean, arg: null, options: { timeout: number }): Promise<unknown>;
  waitForTimeout(ms: number): Promise<void>;
  evaluate<A, R>(fn: (arg: A) => R, arg: A): Promise<R>;
  screenshot(options: { path: string; type?: 'png' | 'jpeg'; quality?: number }): Promise<unknown>;
}
interface Browser {
  newPage(options: { viewport: { width: number; height: number } }): Promise<Page>;
  close(): Promise<void>;
}

const TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
};

/** Camera spots for the pictures: [camera x, y, z, look-at x, y, z]. */
export function pictureViews(count: number, seed: number): number[][] {
  const views = [
    // Behind you at the start, looking into the main square.
    [0, 3.4, 18, 0, 1.6, 0],
    // Across the square from the side, a little higher.
    [-14, 6, 10, 2, 1, -2],
    // High over the land.
    [10, 22, 30, 0, 0, -4],
    // Low among the scenery.
    [16, 2.4, -8, -4, 2, 2],
  ];
  // Each round turns the views a little, so a new round never repeats the last.
  const turn = (seed % 6) * 0.5;
  return views.slice(0, count).map(([x, y, z, tx, ty, tz]) => {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    return [x! * c - z! * s, y!, x! * s + z! * c, tx!, ty!, tz!];
  });
}

/**
 * Pictures of `world`: builds it into `<workDir>/world`, then saves `count` framed views as
 * `<outDir>/<prefix>-<n>.png`. Returns the files.
 */
export async function pictureWorld(
  world: World,
  options: {
    workDir: string;
    outDir: string;
    prefix: string;
    count: number;
    seed?: number;
    /** Picture size in pixels (default 960 x 640). */
    width?: number;
    height?: number;
    /** Save JPEGs (small, for cards) instead of PNGs. */
    jpeg?: boolean;
  },
): Promise<string[]> {
  const dir = join(options.workDir, 'world');
  buildWorld(world, dir);
  const vite = join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js');
  execFileSync(
    'node',
    [vite, 'build', '--mode', 'test', '--outDir', 'dist-test', '--logLevel', 'error'],
    { cwd: dir, stdio: 'pipe' },
  );
  const dist = join(dir, 'dist-test');
  mkdirSync(options.outDir, { recursive: true });

  const { chromium } = createRequire(join(import.meta.dirname, '..', '..', 'qa', 'package.json'))(
    'playwright',
  ) as { chromium: { launch(): Promise<Browser> } };
  const server = createServer((req, res) => {
    let file = normalize(join(dist, decodeURIComponent((req.url ?? '/').split('?')[0]!)));
    if (file.endsWith('/')) file += 'index.html';
    if (!file.startsWith(dist) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res
      .writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
      .end(readFileSync(file));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: options.width ?? 960, height: options.height ?? 640 },
    });
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.waitForFunction(() => '__world' in window, null, { timeout: 60_000 });
    await page.waitForTimeout(1200);
    await page.evaluate(
      () => (window as unknown as { __world: { hud(show: number): void } }).__world.hud(0),
      null,
    );
    const files: string[] = [];
    for (const [i, view] of pictureViews(options.count, options.seed ?? 0).entries()) {
      await page.evaluate(
        (v) =>
          (window as unknown as { __world: { camera(...a: number[]): void } }).__world.camera(...v),
        view,
      );
      await page.waitForTimeout(500);
      const file = join(
        options.outDir,
        `${options.prefix}-${i + 1}.${options.jpeg ? 'jpg' : 'png'}`,
      );
      await page.screenshot(
        options.jpeg ? { path: file, type: 'jpeg', quality: 80 } : { path: file },
      );
      files.push(file);
    }
    return files;
  } finally {
    await browser.close();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * A picture provider (the `PictureProvider` shape in `@sparkplay/pixel`) that pictures the world
 * itself. Pictures are saved in `outDir` and shown from `urlPrefix`.
 */
export function devPictureProvider(options: {
  outDir: string;
  urlPrefix: string;
  /** Where worlds are built (inside the repo, so the build finds its packages). */
  workDir?: string;
}) {
  const workDir = options.workDir ?? join(repoRoot, 'games', 'generated', 'pictures');
  return {
    name: 'dev',
    async draw(request: { world: World; round: number; count: number }) {
      const prefix = `round-${request.round}`;
      const files = await pictureWorld(request.world, {
        workDir: join(workDir, `${prefix}-${process.pid}-${Date.now()}`),
        outDir: options.outDir,
        prefix,
        count: request.count,
        seed: request.round,
      });
      return files.map((f, i) => ({
        id: `${prefix}-${i + 1}`,
        url: `${options.urlPrefix}/${f.split('/').pop()!}`,
      }));
    },
  };
}
