/**
 * Runs the QA agent on a game inside a sandbox (no internet, no secrets, a time limit) and
 * reads back its JSON report. The build and the browser run inside the sandbox too, so the
 * coder's output never runs with network access.
 */
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { QaReport } from '@sparkplay/qa';
import { repoRoot } from './manual.js';
import type { Sandbox } from './sandbox.js';

export interface SandboxQaOptions {
  sandbox: Sandbox;
  /** Layers to run (default: every layer). */
  layers?: readonly string[];
  /** Whole-run limit in milliseconds (default 10 minutes). */
  timeoutMs?: number;
  /** QA work folder (default: `<game>/.qa`). The report is written there as report.json. */
  workDir?: string;
}

export interface SandboxQaResult {
  /** The QA report, or undefined when QA itself crashed or timed out. */
  report: QaReport | undefined;
  /** Why there is no report (timeout, crash output). */
  problem?: string;
  durationMs: number;
}

/** The QA command line. QA must be built first (`pnpm --filter @sparkplay/qa build`). */
export function qaCommand(gameDir: string, workDir: string, layers?: readonly string[]): string[] {
  const cli = join(repoRoot, 'packages/qa/dist/cli.js');
  if (!existsSync(cli))
    throw new Error('QA is not built: run `pnpm --filter @sparkplay/qa build`.');
  return [
    process.execPath,
    cli,
    '--game',
    gameDir,
    '--work',
    workDir,
    '--out',
    join(workDir, 'report.json'),
    ...(layers && layers.length > 0 ? ['--layers', layers.join(',')] : []),
  ];
}

export async function runQaInSandbox(
  gameDir: string,
  options: SandboxQaOptions,
): Promise<SandboxQaResult> {
  const start = performance.now();
  const workDir = options.workDir ?? join(gameDir, '.qa');
  const out = join(workDir, 'report.json');
  rmSync(out, { force: true });
  const result = await options.sandbox.run(qaCommand(gameDir, workDir, options.layers), {
    cwd: repoRoot,
    timeoutMs: options.timeoutMs ?? 600_000,
  });
  const durationMs = Math.round(performance.now() - start);
  if (result.timedOut) return { report: undefined, problem: 'QA timed out.', durationMs };
  if (!existsSync(out)) {
    return {
      report: undefined,
      problem: `QA crashed (exit ${result.code}): ${result.stderr.slice(-2000)}`,
      durationMs,
    };
  }
  return { report: JSON.parse(readFileSync(out, 'utf8')) as QaReport, durationMs };
}
