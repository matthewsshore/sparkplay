/**
 * Fake builder for dev and tests: no models, no QA run. It picks the hand-built reference game
 * closest to the spec (same movement, then same kind of win) and returns its production build.
 * Edits return the base version unchanged. The reference games must be built (`pnpm build`).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GameSpec } from '@sparkplay/spec';
import type { Builder, BuildOutput, GameSource } from './builder';

/**
 * Reference game for each movement (and win type where it matters). A flat (2D) plan only gets
 * flat games ("Just play" has no flat reference game, so it gets the flat walk-around one).
 */
export function pickReferenceGame(spec: GameSpec): string {
  const movement = spec.core.movement.value;
  const win = spec.core.win.value.type;
  const flat = spec.flavor.view?.value === '2d';
  if (movement === 'flying') return 'dragon-star-dash';
  if (movement === 'platformer') return 'fox-forest';
  if (movement === 'auto-runner') return 'robo-rush';
  if (movement === 'top-down' || movement === 'tap-to-move')
    return win === 'survive'
      ? 'cat-vs-broccoli'
      : win === 'just-play' && !flat
        ? 'pup-park-3d'
        : 'bunny-garden-dash';
  return 'blank';
}

function readSource(gameDir: string): GameSource {
  const scripts = join(gameDir, 'src', 'scripts.ts');
  return {
    manifest: JSON.parse(
      readFileSync(join(gameDir, 'src', 'manifest.json'), 'utf8'),
    ) as GameSource['manifest'],
    ...(existsSync(scripts) && { scripts: readFileSync(scripts, 'utf8') }),
  };
}

export function fakeBuilder(options: { referenceRoot: string; delayMs?: number }): Builder {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  return {
    name: 'fake',
    async build(job): Promise<BuildOutput> {
      const game = pickReferenceGame(job.spec);
      const dir = join(options.referenceRoot, game);
      const stages = [
        ['building', 'Building your game'],
        ['testing', 'Testing your game'],
        ['packing', 'Almost ready'],
      ] as const;
      for (const [stage, message] of stages) {
        // Like the real builder: the art made alongside "coding" is waited for before testing.
        if (stage === 'testing') await job.art;
        job.onProgress({ stage, message, attempt: 1 });
        if (options.delayMs) await wait(options.delayMs);
      }
      const bundleDir = join(dir, 'dist');
      if (!existsSync(join(bundleDir, 'index.html')))
        return {
          ok: false,
          attempts: 1,
          costUsd: 0,
          error: `The fake builder needs the reference game "${game}" built (run pnpm build).`,
        };
      return {
        ok: true,
        bundleDir,
        source: job.kind === 'edit' && job.base ? job.base : readSource(dir),
        qaReport: { pass: true, fake: true, referenceGame: game, failures: [] },
        attempts: 1,
        costUsd: 0,
      };
    },
  };
}
