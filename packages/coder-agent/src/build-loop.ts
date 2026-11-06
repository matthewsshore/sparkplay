/**
 * The build loop: spec -> code -> QA -> fix with the QA report -> retry (at most 3 attempts).
 * Every attempt logs its model cost and time and the QA time, and keeps its QA report.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  judgeSpecMatch,
  loadCheckpoints,
  passes,
  saveSpecScenarios,
  scenariosStillValid,
  writeScenarios,
  type QaReport,
  type Scenario,
} from '@sparkplay/qa';
import type { GameManifest, GameSpec } from '@sparkplay/spec';
import { coderSystemPrompt, generateGame, type CoderResult } from './coder.js';
import { repoRoot } from './manual.js';
import {
  addUsage,
  trackCost,
  emptyUsage,
  type ModelClient,
  type ModelMessage,
  type Usage,
} from '@sparkplay/model';
import { lockedChanges } from './locked.js';
import { withSpecView } from './models.js';
import { qaFixRequestText, type ApprovedPeek, type BuildMode } from './prompt.js';
import { runQaInSandbox, type SandboxQaResult } from './run-qa.js';
import { defaultSandbox } from './sandbox.js';
import { gameId, writeGame } from './writer.js';

/** Runs QA on a written game. Production runs it in a sandbox; tests pass a fake. */
export type QaRunner = (gameDir: string, workDir: string) => Promise<SandboxQaResult>;

export interface AttemptLog {
  attempt: number;
  /** What the coder was asked: build from the spec, or fix the last QA report. */
  request: 'build' | 'fix-qa' | 'fix-invalid';
  coder: {
    ok: boolean;
    calls: number;
    usage: Usage;
    costUsd: number;
    models: string[];
    durationMs: number;
    /** Manifest errors left when the coder couldn't produce a valid manifest. */
    errors: string[];
  };
  /** Scenario tests the QA agent wrote from the spec (only when they were (re)written). */
  scenarios?: {
    ok: boolean;
    count: number;
    calls: number;
    costUsd: number;
    durationMs: number;
    errors: string[];
  };
  qa?: {
    pass: boolean;
    failures: number;
    blockers: number;
    durationMs: number;
    /** Set when QA itself crashed or timed out. */
    problem?: string;
    reportPath?: string;
    /** The spec-match vision judge (outside the sandbox): problems found and its cost. */
    vision?: { failures: number; costUsd: number };
  };
}

export interface BuildResult {
  ok: boolean;
  gameId: string;
  /** The game folder of the last attempt that produced a valid manifest. */
  gameDir?: string;
  manifest?: GameManifest;
  scripts?: string;
  /** The last QA report. */
  report?: QaReport;
  attempts: AttemptLog[];
  totals: { costUsd: number; durationMs: number; usage: Usage };
  /** The coder conversation, for edit mode. */
  messages: ModelMessage[];
  /** Where the build log (attempts, cost, time) was written. */
  logPath: string;
}

export interface BuildOptions {
  spec: GameSpec;
  model: ModelClient;
  /**
   * `sneak-peek`: one scene, a minute-long taste, run with the SDK's sneak-peek limits and
   * sketch art. `launch` (default): the full game; with `approvedPeek`, it extends that peek.
   */
  mode?: BuildMode;
  /** For a launch build: the sneak peek the kid approved. Its locked core must stay. */
  approvedPeek?: ApprovedPeek;
  /** At most this many build attempts (default 3). */
  maxAttempts?: number;
  /** Default: the whole QA agent in the best sandbox available. */
  qa?: QaRunner;
  /** Game id (default: from the spec title). */
  id?: string;
  /** Where games are written (default games/generated). */
  root?: string;
  /**
   * Have the QA agent write scenario tests from the spec (layer 3c) with its own prompt and
   * conversation (default true). They are written once and rewritten only if a rebuild renamed
   * an entity they use.
   */
  specScenarios?: boolean;
  /** The model for the scenario writer and the vision judge (default: `model`). */
  qaModel?: ModelClient;
  /**
   * Send QA's checkpoint screenshots and the spec to a vision model (layer 5) after each QA
   * run (default true).
   */
  visionCheck?: boolean;
  /** Called after each attempt (progress for the CLI or the app). */
  onAttempt?: (log: AttemptLog) => void;
  system?: string;
}

/** The game's title from the spec (titles are optional flavor). */
export function specTitle(spec: GameSpec): string {
  return spec.flavor.title?.value ?? 'game';
}

export function sandboxQaRunner(layers?: readonly string[]): QaRunner {
  const sandbox = defaultSandbox();
  return (gameDir, workDir) =>
    runQaInSandbox(gameDir, { sandbox, workDir, ...(layers && { layers }) });
}

export async function buildGameFromSpec(options: BuildOptions): Promise<BuildResult> {
  const start = performance.now();
  const id = options.id ?? gameId(specTitle(options.spec));
  const root = options.root ?? join(repoRoot, 'games', 'generated');
  // Reports and the build log live next to the game, so rewriting the game keeps them.
  const buildDir = join(root, '.builds', id);
  mkdirSync(buildDir, { recursive: true });
  const logPath = join(buildDir, 'build-log.json');
  const qa = options.qa ?? sandboxQaRunner();
  const system = options.system ?? coderSystemPrompt();
  const maxAttempts = options.maxAttempts ?? 3;
  const attempts: AttemptLog[] = [];
  let usage = emptyUsage();
  let costUsd = 0;
  let last: CoderResult | undefined;
  let lastValid: CoderResult | undefined;
  let report: QaReport | undefined;
  let gameDir: string | undefined;
  let ok = false;
  let scenarios: Scenario[] | undefined;

  for (let attempt = 1; attempt <= maxAttempts && !ok; attempt++) {
    const request: AttemptLog['request'] = !last ? 'build' : report ? 'fix-qa' : 'fix-invalid';
    const coderStart = performance.now();
    last = await generateGame({
      spec: options.spec,
      model: options.model,
      system,
      ...(options.mode && { mode: options.mode }),
      ...(options.approvedPeek && {
        approvedPeek: options.approvedPeek,
        check: (manifest: GameManifest) =>
          lockedChanges(options.approvedPeek!.manifest, manifest).map(
            (problem) => `Keep the approved sneak peek: ${problem}`,
          ),
      }),
      ...(last && {
        continueWith: {
          messages: last.messages,
          request:
            request === 'fix-qa' && report
              ? qaFixRequestText(report)
              : 'Your answer still had problems. Start again from the spec and answer with the complete files.',
        },
      }),
    });
    usage = addUsage(usage, last.usage);
    costUsd += last.costUsd;
    const log: AttemptLog = {
      attempt,
      request,
      coder: {
        ok: last.ok,
        calls: last.calls,
        usage: last.usage,
        costUsd: last.costUsd,
        models: last.models,
        durationMs: Math.round(performance.now() - coderStart),
        errors: last.errors,
      },
    };
    if (last.ok && last.manifest) {
      last.manifest = withSpecView(last.manifest, options.spec);
      lastValid = last;
      gameDir = writeGame(last.manifest, last.scripts, {
        id,
        root,
        sneakPeek: options.mode === 'sneak-peek',
      }).dir;
      if (options.specScenarios ?? true) {
        if (!scenarios || !scenariosStillValid(scenarios, last.manifest)) {
          const qaModel = trackCost(options.qaModel ?? options.model);
          const writerStart = performance.now();
          const written = await writeScenarios({
            spec: options.spec,
            manifest: last.manifest,
            model: qaModel,
            sneakPeek: options.mode === 'sneak-peek',
          });
          usage = addUsage(usage, qaModel.usage);
          costUsd += qaModel.costUsd;
          // Invalid scenarios are dropped rather than blocking the build; valid ones still run.
          scenarios = written.scenarios;
          log.scenarios = {
            ok: written.ok,
            count: written.scenarios.length,
            calls: written.calls,
            costUsd: qaModel.costUsd,
            durationMs: Math.round(performance.now() - writerStart),
            errors: written.errors,
          };
          writeFileSync(
            join(buildDir, 'spec-scenarios.json'),
            `${JSON.stringify(scenarios, null, 2)}\n`,
          );
        }
        saveSpecScenarios(gameDir, scenarios);
      }
      const workDir = join(buildDir, `attempt-${attempt}`);
      mkdirSync(workDir, { recursive: true });
      const result = await qa(gameDir, workDir);
      report = result.report;
      // Layer 5's vision judge runs here, outside the sandbox (it needs a model), on the
      // checkpoint screenshots QA saved.
      let vision: { failures: number; costUsd: number } | undefined;
      if (report && (options.visionCheck ?? true)) {
        const checkpoints = loadCheckpoints(workDir);
        if (checkpoints.length > 0) {
          const visionModel = trackCost(options.qaModel ?? options.model);
          const judged = await judgeSpecMatch({
            spec: options.spec,
            checkpoints,
            model: visionModel,
          });
          usage = addUsage(usage, visionModel.usage);
          costUsd += visionModel.costUsd;
          const failures = [...report.failures, ...judged.failures];
          report = { ...report, failures, pass: passes(failures) };
          vision = { failures: judged.failures.length, costUsd: visionModel.costUsd };
        }
      }
      ok = report?.pass ?? false;
      log.qa = {
        pass: ok,
        failures: report?.failures.length ?? 0,
        blockers: report?.failures.filter((f) => f.severity === 'blocker').length ?? 0,
        durationMs: result.durationMs,
        ...(result.problem !== undefined && { problem: result.problem }),
        ...(report && { reportPath: join(workDir, 'report.json') }),
        ...(vision && { vision }),
      };
      if (report)
        writeFileSync(join(workDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
    } else {
      report = undefined;
    }
    attempts.push(log);
    options.onAttempt?.(log);
  }

  const result: BuildResult = {
    ok,
    gameId: id,
    ...(gameDir !== undefined && { gameDir }),
    ...(lastValid?.manifest && { manifest: lastValid.manifest }),
    ...(lastValid?.scripts !== undefined && { scripts: lastValid.scripts }),
    ...(report && { report }),
    attempts,
    totals: {
      costUsd,
      durationMs: Math.round(performance.now() - start),
      usage,
    },
    messages: last?.messages ?? [],
    logPath,
  };
  writeFileSync(
    logPath,
    `${JSON.stringify(
      {
        gameId: id,
        title: specTitle(options.spec),
        mode: options.mode ?? 'launch',
        ok,
        attempts,
        totals: result.totals,
      },
      null,
      2,
    )}\n`,
  );
  return result;
}
