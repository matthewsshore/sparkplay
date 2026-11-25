/// <reference path="spark-window.d.ts" />
/**
 * The replay tool: reproduces failures from a QA report using their seed and input log, in the
 * game's test build (with its real scripts).
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import type { InputLogEntry } from '@sparkplay/sdk/headless';
import { chromium } from 'playwright';
import { openGame } from './browser-session.js';
import type { QaContext } from './layers/layer.js';
import { groupErrors } from './layers/smoke.js';
import type { QaFailure, QaReport } from './report.js';
import type { GameManifest } from '@sparkplay/spec';
import { loadScenarios } from './scenarios/load.js';
import { runScenario } from './scenarios/run-scenario.js';
import { runnable } from './scenarios/rule-check.js';

export interface ReplayFile {
  gameId: string;
  seed: number;
  steps: number;
  inputLog: InputLogEntry[];
}

export interface ReplayResult {
  failure: string;
  replayFile: string;
  reproduced: boolean;
  /** Errors seen while replaying (grouped). */
  errors: string[];
  final: { step: number; status: string; score: number; lives: number | null; entities: number };
  maxEntities: number;
  badPosition: string | null;
}

/** Plays an input log back in the page. Runs in the browser (self-contained). */
export function replayInPage(file: ReplayFile): {
  errors: string[];
  final: ReplayResult['final'];
  maxEntities: number;
  badPosition: string | null;
} {
  const spark = window.__spark;
  const errors: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(' '));
    originalError.apply(console, args);
  };
  spark.setTimeScale(0);
  spark.restart(file.seed);
  spark.sendInput({});
  const byStep = new Map(file.inputLog.map((e) => [e.step, e]));
  let maxEntities = 0;
  let badPosition: string | null = null;
  let state = spark.getState();
  for (let step = 1; step <= file.steps && state.status === 'playing'; step++) {
    const entry = byStep.get(step);
    if (entry) {
      spark.sendInput({ actions: entry.actions, pointer: entry.pointer ?? null });
      if (entry.cheats?.invincible !== undefined)
        spark.setCheat('invincible', entry.cheats.invincible);
      if (entry.teleport) spark.teleport(entry.teleport.x, entry.teleport.y);
    }
    try {
      state = spark.step(1);
    } catch (error) {
      errors.push(`Uncaught: ${(error as Error).message}`);
      break;
    }
    maxEntities = Math.max(maxEntities, state.entities.length);
    const p = state.player;
    // Runs in the page, so the limit is written out (as in `impossiblePosition`).
    const limit = 500_000;
    if (
      p &&
      (!Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        Math.abs(p.x) > limit ||
        Math.abs(p.y) > limit)
    ) {
      badPosition = `(${String(p.x)}, ${String(p.y)}) at step ${state.step}`;
      break;
    }
  }
  console.error = originalError;
  return {
    errors,
    final: {
      step: state.step,
      status: state.status,
      score: state.score,
      lives: state.lives,
      entities: state.entities.length,
    },
    maxEntities,
    badPosition,
  };
}

/** The game folder a replay file belongs to (`<game>/.qa/replays/x.json`). */
export function gameDirOf(replayFile: string): string | undefined {
  const marker = `${sep}.qa${sep}`;
  const i = replayFile.indexOf(marker);
  return i >= 0 ? replayFile.slice(0, i) : undefined;
}

/** Did the replay show the same problem as the failure? */
export function reproduces(
  failure: QaFailure,
  result: Omit<ReplayResult, 'reproduced' | 'failure' | 'replayFile'>,
): boolean {
  const key = (s: string) =>
    s.replace(/ at step \d+ \(seed \d+\)/, '').replace(/ \(\d+ times\)$/, '');
  if (/entities at once/.test(failure.message)) return result.maxEntities > 1500;
  if (/impossible position/.test(failure.message)) return result.badPosition !== null;
  const errorText = /: (Sparkplay error.*|Uncaught: .*)$/.exec(failure.message)?.[1];
  if (errorText)
    return result.errors.some((e) => key(e).includes(key(errorText).split(': ').slice(-1)[0]!));
  return result.errors.length > 0 || result.badPosition !== null;
}

/** Replays every failure in `report` that has a replay. */
export async function replayReport(
  report: QaReport,
  gameDirOverride?: string,
): Promise<ReplayResult[]> {
  const failures = report.failures.filter((f) => f.replay);
  if (failures.length === 0) return [];
  const browser = await chromium.launch();
  const results: ReplayResult[] = [];
  try {
    for (const failure of failures) {
      const replayFile = failure.replay!.inputLog;
      if (!existsSync(replayFile)) throw new Error(`Replay file not found: ${replayFile}`);
      const file = JSON.parse(readFileSync(replayFile, 'utf8')) as ReplayFile;
      const gameDir = resolve(gameDirOverride ?? gameDirOf(replayFile) ?? '.');
      const context: QaContext = {
        gameDir,
        gameId: file.gameId,
        workDir: join(dirname(replayFile), '..', 'replay-run'),
        metrics: { fps: 0, bundleKb: 0 },
        budgetSeconds: 0,
      };
      const session = await openGame(context, browser);
      try {
        // A scenario failure is an assertion: run the scenario again rather than its inputs.
        const scenarioName = /^Scenario "(.+)" failed/.exec(failure.message)?.[1];
        const scenario = scenarioName
          ? loadScenarios(gameDir).scenarios.find((s) => s.scenario.name === scenarioName)
          : undefined;
        if (scenario) {
          const manifestFile = join(gameDir, 'src', 'manifest.json');
          const manifest = existsSync(manifestFile)
            ? (JSON.parse(readFileSync(manifestFile, 'utf8')) as GameManifest)
            : undefined;
          const rerun = await session.page.evaluate(
            runScenario,
            runnable(scenario.scenario, manifest),
          );
          results.push({
            failure: failure.message,
            replayFile,
            reproduced: !rerun.pass,
            errors: rerun.message ? [rerun.message] : [],
            final: {
              step: rerun.steps,
              status: rerun.pass ? 'passed' : 'failed',
              score: 0,
              lives: null,
              entities: 0,
            },
            maxEntities: 0,
            badPosition: null,
          });
          continue;
        }
        const run = await session.page.evaluate(replayInPage, file);
        const errors = groupErrors([...run.errors, ...session.errors]).map((g) => g.message);
        const partial = { ...run, errors };
        results.push({
          failure: failure.message,
          replayFile,
          reproduced: reproduces(failure, partial),
          ...partial,
        });
      } finally {
        await session.close();
      }
    }
  } finally {
    await browser.close();
  }
  return results;
}
