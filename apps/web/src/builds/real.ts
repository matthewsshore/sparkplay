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
import type { Builder, BuildOutput, BuildProgress } from './builder';
import { saveCover } from './cover';

const run = promisify(execFile);

/** The parts of `@sparkplay/coder-agent` the real builder uses (injectable for tests). */
export type CoderAgent = Pick<typeof CoderAgentModule, 'buildGameFromSpec' | 'editGame'>;

export interface RealBuilderOptions {
  /** Default: `@sparkplay/coder-agent`, loaded on first build. */
  agent?: () => Promise<CoderAgent>;
  /** Default: a Claude client from `@sparkplay/model`. */
  model?: () => Promise<ModelClient>;
  /** Builds a game folder for production into `outDir` (default: `vite build`). */
  bundle?: (gameDir: string, outDir: string) => Promise<void>;
  /** The repo root (for Vite); default from the coder agent. */
  repoRoot?: string;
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
              onAttempt: (log) => {
                // After each attempt: a failing QA run means the next attempt fixes it.
                if (log.qa && !log.qa.pass)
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
      const common = {
        attempts: result.attempts.length,
        costUsd: result.totals.costUsd,
        ...(result.report !== undefined && { qaReport: result.report }),
      };
      if (!result.ok || !result.gameDir || !result.manifest)
        return { ok: false, ...common, error: 'The game did not pass QA after every attempt.' };
      progress({ stage: 'packing', message: 'Almost ready' });
      const outDir = join(job.workDir, 'dist');
      try {
        await bundle(result.gameDir, outDir);
        saveCover(join(root, '.builds', id), outDir);
      } catch (error) {
        return {
          ok: false,
          ...common,
          error: `The production build failed: ${(error as Error).message.split('\n')[0]!}`,
        };
      }
      return {
        ok: true,
        ...common,
        bundleDir: outDir,
        source: {
          manifest: result.manifest,
          ...(result.scripts !== undefined && { scripts: result.scripts }),
        },
      };
    },
  };
}
