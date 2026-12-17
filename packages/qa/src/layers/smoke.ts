/// <reference path="../spark-window.d.ts" />
/**
 * QA layer 2, smoke: the test build loads in headless Chromium at a phone viewport, logs no
 * errors, runs at speed, and responds to input. Then it loads in WebKit (Safari) at iPhone and
 * iPad sizes, starts, keeps running and logs no errors (`safariSmoke`; no speed checks there:
 * WebKit's software renderer is slower than any real iPad).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import type { QaFailure } from '../report.js';
import { chromiumFor, PHONE, phoneFor, testBuild } from '../browser-session.js';
import { serveDir } from '../serve.js';
import type { Layer, QaContext } from './layer.js';
import { MAX_FRAME_MS } from '@sparkplay/sdk/headless';
import {
  launchSafari,
  onDevice,
  safariPage,
  SAFARI_DEVICES,
  type SafariDevice,
} from '../safari.js';

export { PHONE };
/** Below this, the frame rate is reported (software rendering in CI is slow, so it's lenient). */
export const MIN_FPS = 8;
/** The fixed-step loop should keep ~60 steps per real second; below this the game is too slow. */
export const MIN_STEPS_PER_SECOND = 45;
/**
 * How many steps a second the game code must manage on its own (timed with `__spark.step`, no
 * drawing): twice real time, so it leaves room to draw.
 */
export const MIN_GAME_STEPS_PER_SECOND = 120;

/**
 * Why a game falls behind 60 steps a second, if it does. The loop never runs more than
 * `MAX_FRAME_MS` of game time a frame (so a slow device slows the game rather than skipping), so
 * under about 4 fps drawing alone holds the steps back: QA's software renderer draws a world's
 * land that slowly. Then the game code is timed on its own, and only slow game code fails.
 */
export function whySlow(speed: {
  stepsPerSecond: number;
  fps: number;
  /** Steps a second the game code manages with no drawing (timed only when needed). */
  gameStepsPerSecond?: number;
}): 'fine' | 'drawing' | 'game' {
  if (speed.stepsPerSecond >= MIN_STEPS_PER_SECOND) return 'fine';
  const drawingBound = speed.fps * (MAX_FRAME_MS / 1000) * 60 < MIN_STEPS_PER_SECOND / 0.9;
  if (drawingBound && (speed.gameStepsPerSecond ?? 0) >= MIN_GAME_STEPS_PER_SECOND)
    return 'drawing';
  return 'game';
}
const PLAY_MS = 4000;
const SEED = 4242;

const fail = (
  severity: QaFailure['severity'],
  message: string,
  suspectedArea: string,
  screenshots?: string[],
): QaFailure => ({
  layer: 'smoke',
  severity,
  message,
  suspectedArea,
  ...(screenshots && { screenshots }),
});

/** Builds the game in test mode (shared with the play layer). */
export const buildTestGame = testBuild;

/** Groups errors that differ only by step and seed numbers; keeps the first wording. */
export function groupErrors(errors: readonly string[]): { message: string; count: number }[] {
  const groups = new Map<string, { message: string; count: number }>();
  for (const message of errors) {
    const key = message.replace(/ at step \d+ \(seed \d+\)/, '');
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { message, count: 1 });
  }
  return [...groups.values()].slice(0, 10);
}

/** Where an error message points: a named script, or the runtime. */
export function areaOf(message: string): string {
  const script = /in script "([^"]+)"/.exec(message);
  return script ? `src/scripts.ts (${script[1]!})` : 'runtime';
}

interface PlayerPos {
  x: number;
  y: number;
}

/**
 * Runs `steps` steps from a fresh game with `seed`, optionally holding keys, and returns the
 * player's path (sampled every 5 steps). Comparing whole paths catches input that only shows
 * up for a moment, like a runner's jump that lands back where it would have been anyway.
 */
async function pathAfter(
  page: Page,
  seed: number,
  steps: number,
  keys: string[],
): Promise<PlayerPos[] | null> {
  await page.evaluate((s) => window.__spark.restart(s), seed);
  for (const key of keys) await page.keyboard.down(key);
  // Let the key events reach the game before stepping.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))));
  const path = await page.evaluate((n) => {
    const points: { x: number; y: number }[] = [];
    for (let i = 0; i < n; i += 5) {
      const state = window.__spark.step(5);
      if (!state.player) return null;
      points.push({ x: state.player.x, y: state.player.y });
    }
    return points;
  }, steps);
  for (const key of keys) await page.keyboard.up(key);
  return path;
}

/** Largest distance between matching points of two paths. */
export function pathDifference(a: readonly PlayerPos[], b: readonly PlayerPos[]): number {
  return Math.max(
    0,
    ...a.map((p, i) => {
      const q = b[i];
      return q ? Math.hypot(p.x - q.x, p.y - q.y) : Infinity;
    }),
  );
}

export async function smokeTest(context: QaContext, browser?: Browser): Promise<QaFailure[]> {
  const outDir = await buildTestGame(context);
  const server = await serveDir(outDir);
  const { browser: b, own: ownBrowser } = await chromiumFor(context, browser);
  const failures: QaFailure[] = [];
  const shots = join(context.workDir, 'screenshots');
  mkdirSync(shots, { recursive: true });
  const shot = join(shots, 'smoke.png');
  const page = await b.newPage({ viewport: phoneFor(context), hasTouch: true, isMobile: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`Uncaught: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  try {
    await page.goto(server.url);
    try {
      await page.waitForFunction(
        () =>
          document.querySelector('canvas') !== null &&
          'window' in globalThis &&
          window.__spark !== undefined,
        null,
        { timeout: 15_000 },
      );
    } catch {
      await page.screenshot({ path: shot }).catch(() => {});
      return [
        fail(
          'blocker',
          `The game didn't start within 15 s.${errors[0] ? ` First error: ${errors[0]}` : ''}`,
          areaOf(errors[0] ?? ''),
          [shot],
        ),
      ];
    }

    // Let it play for a few seconds in real time, measuring frames and game steps.
    const speed = await page.evaluate(async (ms) => {
      const s0 = window.__spark.getState().step;
      const t0 = performance.now();
      let frames = 0;
      await new Promise<void>((done) => {
        const tick = () => {
          frames++;
          if (performance.now() - t0 < ms) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      });
      const seconds = (performance.now() - t0) / 1000;
      return {
        fps: frames / seconds,
        stepsPerSecond: (window.__spark.getState().step - s0) / seconds,
      };
    }, PLAY_MS);
    context.metrics.fps = Math.round(speed.fps);
    await page.screenshot({ path: shot });

    const ended = await page.evaluate(() => window.__spark.getState().status !== 'playing');
    // Behind 60 steps a second: time the game code alone, to tell slow code from slow drawing.
    const gameStepsPerSecond =
      !ended && speed.stepsPerSecond < MIN_STEPS_PER_SECOND
        ? await page.evaluate(() => {
            const t0 = performance.now();
            window.__spark.step(120);
            return 120 / Math.max(0.001, (performance.now() - t0) / 1000);
          })
        : undefined;
    const why = whySlow({ ...speed, ...(gameStepsPerSecond && { gameStepsPerSecond }) });
    if (!ended && why === 'game') {
      failures.push(
        fail(
          'major',
          `The game runs slowly: ${speed.stepsPerSecond.toFixed(0)} steps per second (should be 60).`,
          'runtime',
          [shot],
        ),
      );
    }
    if (speed.fps < MIN_FPS) {
      failures.push(
        fail(
          'minor',
          `Low frame rate: ${speed.fps.toFixed(0)} fps.${why === 'drawing' ? ' Drawing is what holds it back: the game code itself keeps up.' : ''}`,
          'rendering',
          [shot],
        ),
      );
    }

    // Responds to input: same seed, same steps, with and without held keys.
    await page.evaluate(() => window.__spark.setTimeScale(0));
    const idle = await pathAfter(page, SEED, 60, []);
    const moved = await pathAfter(page, SEED, 60, ['ArrowRight', 'ArrowUp', 'Space']);
    if (!idle || !moved) {
      failures.push(
        fail('major', 'The player is not in the first scene.', 'src/manifest.json (player)', [
          shot,
        ]),
      );
    } else if (pathDifference(idle, moved) < 1) {
      failures.push(
        fail(
          'major',
          "The game doesn't respond to input: holding right, up and space changed nothing.",
          "src/manifest.json (player's movement)",
          [shot],
        ),
      );
    }

    // Errors are the root cause of most other problems, so they come first, grouped.
    const errorFailures = groupErrors(errors).map(({ message, count }) =>
      fail(
        message.startsWith('Uncaught') ? 'blocker' : 'major',
        `Error while playing: ${message}${count > 1 ? ` (${count} times)` : ''}`,
        areaOf(message),
        [shot],
      ),
    );
    writeFileSync(join(context.workDir, 'smoke.json'), JSON.stringify({ speed, errors }, null, 2));
    return [...errorFailures, ...failures];
  } finally {
    await page.close();
    if (ownBrowser) await b.close();
    await server.close();
  }
}

/** Real seconds the game plays in Safari before it is checked. */
const SAFARI_PLAY_MS = 2000;

/** One Safari device: the game starts, keeps stepping and logs no errors. */
async function safariSmokeOn(
  context: QaContext,
  browser: Browser,
  url: string,
  device: SafariDevice,
): Promise<QaFailure[]> {
  const where = onDevice(device);
  const shot = join(
    context.workDir,
    'screenshots',
    `smoke-safari-${device.name.toLowerCase()}.png`,
  );
  const page = await browser.newPage(safariPage(device, context.manifest));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`Uncaught: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  try {
    await page.goto(url);
    try {
      await page.waitForFunction(
        () => document.querySelector('canvas') !== null && window.__spark !== undefined,
        null,
        { timeout: 15_000 },
      );
    } catch {
      await page.screenshot({ path: shot }).catch(() => {});
      return [
        fail(
          'blocker',
          `The game didn't start ${where} within 15 s.${errors[0] ? ` First error: ${errors[0]}` : ''}`,
          areaOf(errors[0] ?? ''),
          [shot],
        ),
      ];
    }
    const steps = await page.evaluate(async (ms) => {
      const s0 = window.__spark.getState().step;
      await new Promise((done) => setTimeout(done, ms));
      const state = window.__spark.getState();
      return { moved: state.step - s0, playing: state.status === 'playing' };
    }, SAFARI_PLAY_MS);
    await page.screenshot({ path: shot });
    const failures = groupErrors(errors).map(({ message, count }) =>
      fail(
        message.startsWith('Uncaught') ? 'blocker' : 'major',
        `Error ${where}: ${message}${count > 1 ? ` (${count} times)` : ''}`,
        areaOf(message),
        [shot],
      ),
    );
    if (steps.playing && steps.moved === 0)
      failures.push(
        fail('major', `The game froze ${where}: it started but stopped running.`, 'runtime', [
          shot,
        ]),
      );
    return failures;
  } finally {
    await page.close();
  }
}

/**
 * The smoke check in WebKit (Safari) at iPhone and iPad sizes. Skipped with a note when WebKit
 * isn't installed (a failure when `SPARKPLAY_QA_WEBKIT=required`).
 */
export async function safariSmoke(
  context: QaContext,
  options: { browser?: Browser } = {},
): Promise<{ failures: QaFailure[]; note: string }> {
  const launched = options.browser ? { browser: options.browser } : await launchSafari();
  if ('skipped' in launched) return { failures: [], note: `Safari skipped: ${launched.skipped}` };
  if ('missing' in launched)
    return {
      failures: [fail('blocker', launched.missing, 'qa/smoke (WebKit)')],
      note: 'Safari not checked',
    };
  const outDir = await buildTestGame(context);
  const server = await serveDir(outDir);
  mkdirSync(join(context.workDir, 'screenshots'), { recursive: true });
  try {
    // Every device at once (each in its own page); reported as if one by one: nothing after
    // the first device with a blocker.
    const found = await Promise.all(
      SAFARI_DEVICES.map((device) => safariSmokeOn(context, launched.browser, server.url, device)),
    );
    const failures: QaFailure[] = [];
    for (const one of found) {
      failures.push(...one);
      if (one.some((f) => f.severity === 'blocker')) break;
    }
    return { failures, note: `Safari: ${SAFARI_DEVICES.map((d) => d.name).join(', ')}` };
  } finally {
    if (!options.browser) await launched.browser.close();
    await server.close();
  }
}

export const smokeLayer: Layer = {
  name: 'smoke',
  after: ['static'],
  timed: true,
  prepare: (context) => buildTestGame(context),
  async run(context) {
    const failures = await smokeTest(context);
    const note = `${context.metrics.fps} fps`;
    // Safari only matters once the game works at all (its errors would repeat Chromium's). It
    // runs in the background while the play layers run: nothing there is timed in real time
    // except its own lenient "still running" check.
    if (failures.some((f) => f.severity === 'blocker')) return { failures, note };
    return {
      failures,
      note,
      later: async () => {
        const safari = await safariSmoke(context);
        return { failures: [...failures, ...safari.failures], note: `${note}; ${safari.note}` };
      },
    };
  },
};
