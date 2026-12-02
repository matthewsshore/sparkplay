/**
 * The real builder: the coder agent's build loop (coder -> sandboxed QA -> fix, up to 3
 * attempts) for sneak peeks and launches, and edit mode for edits. A passing game is then
 * built for production with Vite (the bundle that gets hosted). Costs real model calls, so
 * the app only uses it when `SPARKPLAY_BUILDER=real` is set and a key is present.
 *
 * The coder agent is loaded on first use, so the app doesn't load the build pipeline (QA,
 * Playwright) until a real build runs.
 */
import { execFile } from 'node:child_process';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';
import type * as CoderAgentModule from '@sparkplay/coder-agent';
import type { ModelClient } from '@sparkplay/model';
import type { GameManifest } from '@sparkplay/spec';
import type { Builder, BuildOutput, BuildProgress } from './builder';
import { saveCover } from './cover';

const run = promisify(execFile);

/** The parts of `@sparkplay/coder-agent` the real builder uses (injectable for tests). */
export type CoderAgent = Pick<
  typeof CoderAgentModule,
  'buildGameFromSpec' | 'editGame' | 'buildFromTemplate' | 'sandboxQaRunner'
>;

/** Launches that keep failing QA get this many attempts at a simpler version (the rescue). */
export const RESCUE_ATTEMPTS = 2;
/** The background build of a rescued game's full idea: at most this many attempts. */
export const BACKGROUND_ATTEMPTS = 3;

export interface RealBuilderOptions {
  /** Default: `@sparkplay/coder-agent`, loaded on first build. */
  agent?: () => Promise<CoderAgent>;
  /** Default: a Claude client from `@sparkplay/model`. */
  model?: () => Promise<ModelClient>;
  /** Builds a game folder for production into `outDir` (default: `vite build`). */
  bundle?: (gameDir: string, outDir: string) => Promise<void>;
  /** The repo root (for Vite); default from the coder agent. */
  repoRoot?: string;
  /**
   * Opens the production build the way the app serves it and checks it draws a game (default:
   * the QA agent's `checkShipped`). QA plays the test build; this is what kids get.
   */
  shipped?: (distDir: string, manifest: GameManifest) => Promise<ShippedResult>;
}

export interface ShippedResult {
  ok: boolean;
  problem?: string;
  errors?: string[];
}

export function realBuilder(options: RealBuilderOptions = {}): Builder {
  const agent =
    options.agent ??
    (async (): Promise<CoderAgent> => import(/* turbopackIgnore: true */ '@sparkplay/coder-agent'));
  const model =
    options.model ??
    (async () => {
      const { AnthropicModelClient } = await import(/* turbopackIgnore: true */ '@sparkplay/model');
      return new AnthropicModelClient();
    });
  const bundle =
    options.bundle ??
    (async (gameDir: string, outDir: string) => {
      const root =
        options.repoRoot ??
        (await import(/* turbopackIgnore: true */ '@sparkplay/coder-agent')).repoRoot;
      await run(
        process.execPath,
        [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', outDir, '--emptyOutDir'],
        { cwd: gameDir, timeout: 120_000 },
      );
    });

  const shipped =
    options.shipped ??
    (async (distDir: string, manifest: GameManifest): Promise<ShippedResult> => {
      const { checkShipped } = await import(/* turbopackIgnore: true */ '@sparkplay/coder-agent');
      return checkShipped(distDir, manifest);
    });

  return {
    name: 'real',
    async build(job): Promise<BuildOutput> {
      const progress = (p: BuildProgress) => job.onProgress(p);
      progress({ stage: 'building', message: 'Building your game', attempt: 1 });
      const coder = await agent();
      const client = await model();
      // Games must live inside the repo, at the same depth as the reference games: their
      // tsconfig extends the repo's base config and their build needs the repo's Vite. A
      // temp folder outside the repo can't build at all. Each build gets its own id.
      const repo =
        options.repoRoot ??
        (await import(/* turbopackIgnore: true */ '@sparkplay/coder-agent')).repoRoot;
      const root = join(repo, 'games', 'generated');
      const id = `web-${basename(job.workDir).replace(/^sparkplay-build-/, '')}`.toLowerCase();
      const result =
        job.kind === 'edit'
          ? await coder.editGame({
              game: job.base!,
              request: job.request ?? '',
              spec: job.spec,
              model: client,
              root,
              id,
              ...(job.made && { made: job.made }),
              ...(job.look && { look: job.look }),
              ...(job.background && {
                maxAttempts: BACKGROUND_ATTEMPTS,
                stopWhenStuck: true,
              }),
            })
          : await coder.buildGameFromSpec({
              spec: job.spec,
              ...(job.design && { design: job.design }),
              model: client,
              mode: job.kind,
              ...(job.kind === 'launch' && job.base && { approvedPeek: job.base }),
              root,
              id,
              ...(job.made && { made: job.made }),
              ...(job.look && { look: job.look }),
              // A launch that keeps failing gets simpler until it works (never a failed build).
              ...(job.kind === 'launch' && { rescue: RESCUE_ATTEMPTS }),
              onAttempt: (log) => {
                // After each attempt: a failing QA run means the next attempt fixes it (the last
                // normal attempt's failure starts the rescue: a simpler version).
                if (log.qa && !log.qa.pass && log.attempt >= 3 && job.kind === 'launch')
                  progress({
                    stage: 'fixing',
                    message: 'Fixing a tricky part of your game',
                    attempt: log.attempt + 1,
                  });
                else if (log.qa && !log.qa.pass)
                  progress({
                    stage: 'fixing',
                    message: 'Fixing a few things',
                    attempt: log.attempt + 1,
                  });
                // A working launch below the looks bar (the build loop's LOOKS_BAR, 7) gets
                // one more attempt to look better.
                else if (
                  job.kind === 'launch' &&
                  log.request !== 'improve-looks' &&
                  log.qa?.pass &&
                  (log.qa.looks?.score ?? 10) < 7
                )
                  progress({
                    stage: 'polishing',
                    message: 'Making it look good',
                    attempt: log.attempt + 1,
                  });
                else
                  progress({
                    stage: 'testing',
                    message: 'Testing your game',
                    attempt: log.attempt,
                  });
              },
            });
      let common: Omit<BuildOutput, 'ok'> = {
        attempts: result.attempts.length,
        costUsd: result.totals.costUsd,
        ...(result.report !== undefined && { qaReport: result.report }),
      };
      let game = result.ok
        ? { gameDir: result.gameDir, manifest: result.manifest, scripts: result.scripts }
        : undefined;
      if (result.ok && 'simplified' in result && result.simplified)
        common = {
          ...common,
          rescue: { how: 'simpler', note: result.simplified, failedWith: result.failedWith ?? [] },
        };
      // Still failing after the simpler version: the kind's reference game, dressed in the kid's
      // hero and world (it passes QA like the reference games do).
      const fromTemplate = async (failedWith: string[]) => {
        progress({ stage: 'fixing', message: 'Making a simpler version of your game' });
        const rescued = await coder.buildFromTemplate({
          spec: job.spec,
          qa: coder.sandboxQaRunner(),
          id,
          root,
          ...(job.made && { made: job.made }),
          ...(job.look && { look: job.look }),
        });
        if (!rescued.ok) return false;
        game = { gameDir: rescued.gameDir, manifest: rescued.manifest, scripts: rescued.scripts };
        common = {
          ...common,
          ...(rescued.report && { qaReport: rescued.report }),
          rescue: {
            how: 'template',
            note: 'I made a simpler version of your game, so it works. Some of your ideas were too tricky this time.',
            failedWith,
          },
        };
        return true;
      };
      if (!result.ok && job.kind === 'launch')
        await fromTemplate(
          ('failedWith' in result ? result.failedWith : undefined) ??
            (result.report?.failures ?? [])
              .filter((f) => f.severity !== 'minor')
              .map((f) => f.message.slice(0, 300)),
        );
      if (!game?.gameDir || !game.manifest)
        return { ok: false, ...common, error: 'The game did not pass QA after every attempt.' };
      progress({ stage: 'packing', message: 'Almost ready' });
      const outDir = join(job.workDir, 'dist');
      // The production build, then the shipped check: the files kids get must draw a game.
      const pack = async (): Promise<string | undefined> => {
        try {
          await bundle(game!.gameDir!, outDir);
        } catch (error) {
          return `The production build failed: ${(error as Error).message.split('\n')[0]!}`;
        }
        const check = await shipped(outDir, game!.manifest!);
        if (check.ok) return undefined;
        console.warn(
          `[build ${id}] the production build doesn't play: ${check.problem ?? ''}`,
          check.errors ?? [],
        );
        return `The finished game didn't start: ${check.problem ?? 'it stayed a blank screen'}`;
      };
      let packError = await pack();
      // A launch never ends there: the guaranteed version (unless that is what just failed).
      if (packError && job.kind === 'launch' && common.rescue?.how !== 'template') {
        if (await fromTemplate([packError.slice(0, 300)])) packError = await pack();
      }
      // An edit that doesn't start is a failed edit: the kid keeps the version that works.
      if (packError) return { ok: false, ...common, error: packError };
      saveCover(join(root, '.builds', id), outDir);
      return {
        ok: true,
        ...common,
        bundleDir: outDir,
        source: {
          manifest: game.manifest,
          ...(game.scripts !== undefined && { scripts: game.scripts }),
        },
      };
    },
  };
}
