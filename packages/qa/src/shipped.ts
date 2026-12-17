/**
 * The shipped check (2026-12-02): QA plays a game's test build, but kids get its production build
 * (no test API, minified). A game whose test build passed once shipped as a black screen. So the
 * exact files that will be hosted are opened the way the app serves them (the page sandboxed to an
 * opaque origin, inside a sandboxed frame at the phone size the kid holds) and must draw a game
 * within a few seconds, with no errors. Then the same in WebKit (Safari) at iPhone and iPad sizes
 * (2026-12-17; `safari.ts`), since many kids play on an iPad. Free; about 10-40 s.
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContextOptions } from 'playwright';
import { bundleSources, pinConnectSrc, type GameManifest } from '@sparkplay/spec';
import { phoneFor } from './browser-session.js';
import { BLANK_COLORS, BLANK_SHARE } from './layers/spec-match.js';
import { launchSafari, onDevice, safariPage, SAFARI_DEVICES } from './safari.js';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

export interface ShippedCheck {
  ok: boolean;
  /** The screen stayed blank (one colour) the whole time. */
  blank: boolean;
  /** Page errors, console errors and files that failed to load. */
  errors: string[];
  /** What was wrong, in one sentence (when not ok). */
  problem?: string;
  /** The last screenshot (PNG). */
  screenshot?: Buffer;
  /** The Safari device the game failed on (when it drew in Chromium but not in Safari). */
  device?: 'iPhone' | 'iPad';
  /** What happened in Safari: checked on which devices, or why it was skipped. */
  safari?: string;
}

/** The page that frames the game the way the app's play page does. */
const FRAME_PAGE = (width: number, height: number) =>
  `<!doctype html><body style="margin:0;background:#000"><iframe src="/game/index.html" sandbox="allow-scripts" allow="autoplay; fullscreen" style="width:${width}px;height:${height}px;border:0;display:block"></iframe></body>`;

/** Serves the built game under /game/ with the app's headers (see apps/web bundleHeaders). */
async function serveShipped(dir: string, width: number, height: number) {
  const root = resolve(dir);
  const server: Server = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]!);
    if (path === '/') {
      res.writeHead(200, { 'content-type': TYPES['.html']! }).end(FRAME_PAGE(width, height));
      return;
    }
    const file = normalize(join(root, path.replace(/^\/game\//, '/')));
    if (!path.startsWith('/game/') || !file.startsWith(root + '/') || !existsSync(file)) {
      res.writeHead(404).end('Not found');
      return;
    }
    if (!statSync(file).isFile()) {
      res.writeHead(404).end('Not found');
      return;
    }
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    const html = type.startsWith('text/html');
    res.writeHead(200, {
      'content-type': type,
      'access-control-allow-origin': '*',
      'cross-origin-resource-policy': 'cross-origin',
      'x-content-type-options': 'nosniff',
      ...(html && { 'content-security-policy': 'sandbox allow-scripts' }),
    });
    // The page's connect-src pinned to the game's folder, as the app serves it (bundle-csp.ts).
    if (html)
      res.end(pinConnectSrc(readFileSync(file, 'utf8'), bundleSources(req.headers.host, '/game/')));
    else createReadStream(file).pipe(res);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/`,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}

/** How much of a PNG is one colour, and how many colours it has (in the browser). */
async function measure(png: string): Promise<{ dominantShare: number; colors: number }> {
  const image = new Image();
  await new Promise<void>((done, fail) => {
    image.onload = () => done();
    image.onerror = () => fail(new Error('screenshot did not load'));
    image.src = png;
  });
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const g = canvas.getContext('2d')!;
  g.drawImage(image, 0, 0);
  const data = g.getImageData(0, 0, canvas.width, canvas.height).data;
  const counts = new Map<number, number>();
  for (let i = 0; i < data.length; i += 4) {
    const key = ((data[i]! >> 4) << 8) | ((data[i + 1]! >> 4) << 4) | (data[i + 2]! >> 4);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const top = Math.max(...counts.values());
  return { dominantShare: top / (data.length / 4), colors: counts.size };
}

/** Errors a game can log that don't stop it (the browser's own GPU notes). */
const HARMLESS = [/GL Driver Message/i, /GPU stall/i, /AudioContext was not allowed/i];

export interface CheckShippedOptions {
  /** Chromium to check with (one is launched when not given), or false to skip it. */
  browser?: Browser | false;
  /**
   * WebKit (Safari) to check with at iPhone and iPad sizes: a browser, or false to skip. When not
   * given, one is launched if installed (see `safari.ts`: `SPARKPLAY_QA_WEBKIT`).
   */
  webkit?: Browser | false;
  /** How long it may take to draw (models and the land load first). */
  timeoutMs?: number;
}

/**
 * Opens the production build in `distDir` as the app would and checks it draws a game: in
 * Chromium at the phone size, then in WebKit (Safari) at iPhone and iPad sizes.
 */
export async function checkShipped(
  distDir: string,
  manifest: Pick<GameManifest, 'display'> | undefined,
  options: CheckShippedOptions = {},
): Promise<ShippedCheck> {
  if (!existsSync(join(distDir, 'index.html')))
    return {
      ok: false,
      blank: true,
      errors: [],
      problem: 'The production build has no index.html.',
    };
  const size = phoneFor(manifest ? { manifest: manifest as GameManifest } : {});
  let chrome: ShippedCheck = { ok: true, blank: false, errors: [] };
  if (options.browser !== false) {
    const browser = options.browser ?? (await chromium.launch());
    try {
      chrome = await checkIn(
        distDir,
        browser,
        { viewport: size, hasTouch: true, isMobile: true },
        options,
      );
    } finally {
      if (!options.browser) await browser.close();
    }
  }
  if (!chrome.ok || options.webkit === false) return chrome;

  const launched = options.webkit ? { browser: options.webkit } : await launchSafari();
  if ('skipped' in launched) return { ...chrome, safari: launched.skipped };
  if ('missing' in launched)
    return { ...chrome, ok: false, problem: launched.missing, safari: launched.missing };
  try {
    // Both devices at once (roadmap C5); the first failing one in order is reported.
    const checks = await Promise.all(
      SAFARI_DEVICES.map((device) =>
        checkIn(distDir, launched.browser, safariPage(device, manifest), options),
      ),
    );
    for (const [i, check] of checks.entries()) {
      const device = SAFARI_DEVICES[i]!;
      if (!check.ok) {
        const where = onDevice(device);
        return {
          ...check,
          errors: check.errors.map((e) => `${where}: ${e}`),
          problem: check.problem!.replace(
            'The game that would be hosted',
            `The game that would be hosted, ${where},`,
          ),
          device: device.name,
        };
      }
    }
    return { ...chrome, safari: `checked on ${SAFARI_DEVICES.map((d) => d.name).join(' and ')}` };
  } finally {
    if (!options.webkit) await launched.browser.close();
  }
}

/** One browser at one size: the hosted files must draw a game with no errors. */
async function checkIn(
  distDir: string,
  browser: Browser,
  pageOptions: BrowserContextOptions & { viewport: { width: number; height: number } },
  options: CheckShippedOptions,
): Promise<ShippedCheck> {
  const { width, height } = pageOptions.viewport;
  const server = await serveShipped(distDir, width, height);
  const page = await browser.newPage(pageOptions);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`Uncaught: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !HARMLESS.some((h) => h.test(m.text())))
      errors.push(m.text().slice(0, 500));
  });
  page.on('requestfailed', (r) =>
    errors.push(`Failed to load ${r.url()}: ${r.failure()?.errorText ?? 'error'}`),
  );
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`Failed to load ${r.url()}: HTTP ${r.status()}`);
  });
  try {
    await page.goto(server.url);
    const deadline = Date.now() + (options.timeoutMs ?? 20_000);
    let screenshot: Buffer | undefined;
    let blank = true;
    // Drawn = not one colour; then a moment more for errors that come after the first frame.
    while (Date.now() < deadline) {
      await page.waitForTimeout(500);
      screenshot = await page.screenshot();
      const stats = await page.evaluate(
        measure,
        `data:image/png;base64,${screenshot.toString('base64')}`,
      );
      blank = stats.dominantShare > BLANK_SHARE && stats.colors <= BLANK_COLORS;
      if (!blank) {
        await page.waitForTimeout(1500);
        screenshot = await page.screenshot();
        break;
      }
    }
    const problem = blank
      ? `The game that would be hosted stays a blank screen${errors[0] ? `: ${errors[0]}` : '.'}`
      : errors.length > 0
        ? `The game that would be hosted has errors: ${errors[0]}`
        : undefined;
    return {
      ok: problem === undefined,
      blank,
      errors,
      ...(problem && { problem }),
      ...(screenshot && { screenshot }),
    };
  } finally {
    await page.close();
    await server.close();
  }
}
