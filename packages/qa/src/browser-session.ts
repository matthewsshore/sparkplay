/// <reference path="spark-window.d.ts" />
/** Opens a game's test build in headless Chromium (building it once per QA run). */
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import type { QaContext } from './layers/layer.js';
import { serveDir } from './serve.js';

/** Phone viewport (portrait), with touch so on-screen buttons show where used. */
export const PHONE = { width: 390, height: 844 };
/** The same phone turned sideways: how kids hold it for a landscape game. */
export const PHONE_SIDEWAYS = { width: PHONE.height, height: PHONE.width };

/**
 * The phone as a kid holds it for this game: sideways for a game wider than tall (3D walk-around
 * games are landscape and wait behind a "turn your phone sideways" card on a phone held upright).
 */
export function phoneFor(context: Pick<QaContext, 'manifest'>): typeof PHONE {
  const display = context.manifest?.display;
  const wide = (display?.width ?? 0) > (display?.height ?? 0);
  return wide ? PHONE_SIDEWAYS : PHONE;
}

/** Test builds under way, so layers asking at once (or the run starting it early) share one. */
const building = new WeakMap<QaContext, Promise<string>>();

/** Builds the game in test mode (with window.__spark) into the work folder, once. */
export function testBuild(context: QaContext): Promise<string> {
  if (context.testBuildDir) return Promise.resolve(context.testBuildDir);
  let build = building.get(context);
  if (!build) {
    build = (async () => {
      const outDir = join(context.workDir, 'build-test');
      const vite = await import('vite');
      await vite.build({
        root: context.gameDir,
        configFile: join(context.gameDir, 'vite.config.ts'),
        mode: 'test',
        logLevel: 'silent',
        build: { outDir, emptyOutDir: true },
      });
      context.testBuildDir = outDir;
      return outDir;
    })();
    building.set(context, build);
  }
  return build;
}

/**
 * The Chromium to open the game in: the one given, else the QA run's shared one, else a new one
 * (`own`: the caller closes it).
 */
export async function chromiumFor(
  context: Pick<QaContext, 'chromium'>,
  browser?: Browser,
): Promise<{ browser: Browser; own: boolean }> {
  if (browser) return { browser, own: false };
  if (context.chromium) return { browser: await context.chromium(), own: false };
  return { browser: await chromium.launch(), own: true };
}

export interface GameSession {
  page: Page;
  /** Page errors and console errors seen so far. */
  errors: string[];
  /** True once window.__spark is ready. */
  started: boolean;
  close(): Promise<void>;
}

/** Opens the game and waits (up to `timeoutMs`) for it to start. */
export async function openGame(
  context: QaContext,
  browser?: Browser,
  timeoutMs = 15_000,
): Promise<GameSession> {
  const dir = await testBuild(context);
  const server = await serveDir(dir);
  const { browser: b, own: ownBrowser } = await chromiumFor(context, browser);
  const page = await b.newPage({ viewport: phoneFor(context), hasTouch: true, isMobile: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`Uncaught: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(server.url);
  let started = true;
  try {
    await page.waitForFunction(
      () => document.querySelector('canvas') !== null && window.__spark !== undefined,
      null,
      {
        timeout: timeoutMs,
      },
    );
  } catch {
    started = false;
  }
  return {
    page,
    errors,
    started,
    close: async () => {
      await page.close();
      if (ownBrowser) await b.close();
      await server.close();
    },
  };
}
