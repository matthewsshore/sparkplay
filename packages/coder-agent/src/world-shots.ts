/**
 * Screenshots of a built world (`pnpm world --shots`): headless Chromium walks the test build
 * (`dist-test`, which has `window.__world`) to the start, an area, the home's door, a wild pet
 * (and says hi) and inside the home, and saves a picture of each. Reports page errors.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
/** The bit of Playwright this uses (it comes with the QA package). */
interface Page {
  on(event: 'pageerror', fn: (e: Error) => void): void;
  on(event: 'console', fn: (m: { type(): string; text(): string }) => void): void;
  goto(url: string): Promise<unknown>;
  waitForFunction(fn: () => boolean, arg: null, options: { timeout: number }): Promise<unknown>;
  waitForTimeout(ms: number): Promise<void>;
  evaluate<A, R>(fn: (arg: A) => R, arg: A): Promise<R>;
  evaluate<R>(fn: () => R): Promise<R>;
  screenshot(options: { path: string }): Promise<unknown>;
  keyboard: { press(key: string): Promise<void> };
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
  '.png': 'image/png',
};

interface Spot {
  x: number;
  z: number;
}
interface Layout {
  areas: { center: Spot }[];
  home?: { door: Spot };
  wildPets: Spot[];
}

export async function worldShots(
  dist: string,
  out: string,
): Promise<{ files: string[]; errors: string[]; state: unknown }> {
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
  const errors: string[] = [];
  const files: string[] = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.waitForFunction(() => '__world' in window, null, {
      timeout: 60_000,
    });
    const go = async (s: Spot, dz = 0) => {
      await page.evaluate(
        ([x, z]) =>
          (window as unknown as { __world: Record<string, (...a: number[]) => unknown> }).__world
            .teleport!(x!, z!),
        [s.x, s.z + dz],
      );
      await page.waitForTimeout(900);
    };
    const shot = async (name: string) => {
      const file = `${out}-${name}.png`;
      await page.screenshot({ path: file });
      files.push(file);
    };
    await page.waitForTimeout(1500);
    await shot('1-start');
    const [land] = await page.evaluate(
      () =>
        (window as unknown as { __world: Record<string, (...a: number[]) => unknown> }).__world
          .layout!() as Layout[],
    );
    if (land?.areas[1]) {
      await go(land.areas[1].center, 7);
      await shot('2-area');
    }
    if (land?.home) {
      await go({ x: land.home.door.x * 1.3, z: land.home.door.z * 1.3 });
      await shot('3-home');
    }
    const wild = land?.wildPets[0];
    if (wild) {
      await go({ x: wild.x + 1.4, z: wild.z + 1.4 });
      // Wild pets wander: step right up to where it is now.
      const now = await page.evaluate(
        () =>
          (
            (window as unknown as { __world: Record<string, () => unknown> }).__world.wild!() as {
              x: number;
              z: number;
            }[]
          )[0],
      );
      if (now) await go({ x: now.x + 1, z: now.z + 1 });
      await page.keyboard.press('e');
      await page.waitForTimeout(600);
      await shot('4-friend');
    }
    if (land?.home) {
      await go(land.home.door);
      await page.waitForTimeout(600);
      await shot('5-inside');
    }
    const state = await page.evaluate(() =>
      (window as unknown as { __world: Record<string, (...a: number[]) => unknown> }).__world
        .state!(),
    );
    return { files, errors, state };
  } finally {
    await browser.close();
    server.close();
  }
}
