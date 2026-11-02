/**
 * QA layer 2, smoke: the test build loads in headless Chromium at a phone viewport, logs no
 * errors, runs at speed, and responds to input.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import type { QaFailure } from '../report.js';
import { serveDir } from '../serve.js';
import type { Layer, QaContext } from './layer.js';

/** Phone viewport (portrait), with touch so on-screen buttons show where used. */
export const PHONE = { width: 390, height: 844 };
/** Below this, the frame rate is reported (software rendering in CI is slow, so it's lenient). */
export const MIN_FPS = 8;
/** The fixed-step loop should keep ~60 steps per real second; below this the game is too slow. */
export const MIN_STEPS_PER_SECOND = 45;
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

/** Builds the game in test mode (with window.__spark) into the work folder. */
export async function buildTestGame(context: QaContext): Promise<string> {
  const outDir = join(context.workDir, 'build-test');
  const { build } = await import('vite');
  await build({
    root: context.gameDir,
    configFile: join(context.gameDir, 'vite.config.ts'),
    mode: 'test',
    logLevel: 'silent',
    build: { outDir, emptyOutDir: true },
  });
  return outDir;
}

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
  const ownBrowser = !browser;
  const b = browser ?? (await chromium.launch());
  const failures: QaFailure[] = [];
  const shots = join(context.workDir, 'screenshots');
  mkdirSync(shots, { recursive: true });
  const shot = join(shots, 'smoke.png');
  const page = await b.newPage({ viewport: PHONE, hasTouch: true, isMobile: true });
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
    if (!ended && speed.stepsPerSecond < MIN_STEPS_PER_SECOND) {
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
        fail('minor', `Low frame rate: ${speed.fps.toFixed(0)} fps.`, 'rendering', [shot]),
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

export const smokeLayer: Layer = {
  name: 'smoke',
  async run(context) {
    const failures = await smokeTest(context);
    return { failures, note: `${context.metrics.fps} fps` };
  },
};
