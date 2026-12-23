/**
 * The app's builder and build runner. The fake builder is the default; the real build loop
 * only runs when explicitly asked for (`SPARKPLAY_BUILDER=real`) and a key is set, so testing
 * the app never spends money by accident.
 */
import { lookId } from '@sparkplay/spec';
import { join } from 'node:path';
import { APP_DIR, getDb } from '@/db/client';
import type { Builder } from './builder';
import { fakeBuilder } from './fake';
import { realBuilder } from './real';
import { startBackground } from './background';
import { BuildRunner } from './runner';
import { MISSING_KEY } from '@/missing-key';
import { madeDrawing, madeFor, startPieces } from '@/kid/made';
import { singleton } from '@/singleton';
import { setPerfGauge } from '@/perf/server';
import { localBundleStore, type BundleStore } from './store';

export type BuilderChoice = { name: 'fake' | 'real'; reason: string };

export function chooseBuilder(
  env: Record<string, string | undefined> = process.env,
): BuilderChoice {
  const wanted = env.SPARKPLAY_BUILDER ?? 'fake';
  const hasKey = Boolean(env.SPARKPLAY_ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY);
  if (wanted === 'real' && hasKey) return { name: 'real', reason: 'SPARKPLAY_BUILDER=real' };
  if (wanted === 'real')
    return { name: 'fake', reason: 'SPARKPLAY_BUILDER=real but no API key is set' };
  if (wanted !== 'fake')
    return { name: 'fake', reason: `Unknown SPARKPLAY_BUILDER "${wanted}" (use fake or real)` };
  return { name: 'fake', reason: 'default (set SPARKPLAY_BUILDER=real for real builds)' };
}

export const REFERENCE_GAMES_DIR = join(APP_DIR, '..', '..', 'games', 'reference');
export const BUNDLES_DIR = join(APP_DIR, '.data', 'bundles');

export function createBuilder(choice: BuilderChoice = chooseBuilder()): Builder {
  return choice.name === 'real'
    ? realBuilder({ repoRoot: join(APP_DIR, '..', '..') })
    : fakeBuilder({ referenceRoot: REFERENCE_GAMES_DIR, delayMs: 600 });
}

/**
 * True when a built game is wider than tall (3D walk-around games are landscape): pages frame
 * it wide. False when unknown.
 */
export function isWideGame(bundleKey: string, store: BundleStore = getBundleStore()): boolean {
  try {
    const display = store.source(bundleKey).manifest.display;
    return (display?.width ?? 720) > (display?.height ?? 1280);
  } catch {
    return false;
  }
}

/** Where the app keeps built games. */
export function getBundleStore(): BundleStore {
  return singleton('bundle-store', () =>
    localBundleStore(process.env.SPARKPLAY_BUNDLES_DIR ?? BUNDLES_DIR),
  );
}

/**
 * How many builds run at once (`SPARKPLAY_BUILD_CONCURRENCY`, 1-4; default 2). One at a time
 * made the fourth kid in a room wait 20 minutes; two real builds side by side are what the
 * benchmark runs, and fit a laptop. More needs a bigger machine (each build runs a browser).
 */
export function buildConcurrency(env: Record<string, string | undefined> = process.env): number {
  const n = Number.parseInt(env.SPARKPLAY_BUILD_CONCURRENCY ?? '', 10);
  return Number.isFinite(n) ? Math.min(4, Math.max(1, n)) : 2;
}

/** The app's build runner (one per server process); resumes queued builds on start. */
export function getBuildRunner(): Promise<BuildRunner> {
  return singleton('build-runner', async () => {
    const choice = chooseBuilder();
    // Asking for real builds without a key is a setup mistake: say so instead of quietly
    // building the 2D sample games.
    if (process.env.SPARKPLAY_BUILDER === 'real' && choice.name !== 'real')
      throw new Error(MISSING_KEY('SPARKPLAY_BUILDER', 'builds'));
    console.log(`[builds] using the ${choice.name} builder: ${choice.reason}`);
    const runner = new BuildRunner({
      db: await getDb(),
      builder: createBuilder(choice),
      store: getBundleStore(),
      concurrency: buildConcurrency(),
      // The game's pieces nobody has a model for are made first (a shark), then the build gets
      // everything made for it.
      made: (gameId, spec, design) => {
        startPieces(
          gameId,
          spec,
          madeDrawing(process.env, spec.flavor.artStyle?.value, undefined, spec.flavor.view?.value),
          design ?? undefined,
        );
        return madeFor(gameId, lookId(spec.flavor.artStyle?.value));
      },
      // A launch rescued as a simpler version: its full idea is tried again in the background,
      // within the caps.
      afterRescue: async (gameId, rescue) => {
        const started = await startBackground(await getDb(), runner, gameId, rescue);
        console.log(
          `[builds] ${gameId}: ${started.started ? 'background build of the full idea started' : `no background build (${started.reason})`}`,
        );
      },
    });
    // Freezes and health lines in the server log say how many builds were running.
    setPerfGauge('builds', () => runner.active);
    setPerfGauge('queued', () => runner.waiting);
    await runner.recover();
    return runner;
  });
}
