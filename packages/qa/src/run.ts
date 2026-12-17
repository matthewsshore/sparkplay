/**
 * Runs the QA layers on one game and builds the report.
 *
 * Layers run in order, except where a layer says it only needs some of the earlier ones
 * (`Layer.after`): then it starts as soon as those are done, alongside the others (2026-12-17,
 * roadmap C5: QA time). The report is the same as running them one by one: a layer after a
 * blocker is reported as skipped, even if it had already started.
 */
import { mkdirSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { chromium, type Browser } from 'playwright';
import type { Layer, LayerResult, QaContext } from './layers/layer.js';
import { checkManifest } from './manifest-check.js';
import { passes, type QaFailure, type QaLayer, type QaReport } from './report.js';

export interface RunOptions {
  gameDir: string;
  /** Layers to run, in order. */
  layers: readonly Layer[];
  workDir: string;
  budgetSeconds?: number;
  /** Stop after the first layer with a blocker (later layers would only add noise). */
  stopOnBlocker?: boolean;
}

/** Monotonic milliseconds for durations (QA is not game code; real time is fine here). */
const now = () => performance.now();

const hasBlocker = (failures: readonly QaFailure[]) =>
  failures.some((f) => f.severity === 'blocker');

/** A layer that ran: its result (with any background part merged) and how long it took. */
interface Outcome {
  result: LayerResult;
  startedAt: number;
  durationMs: number;
}

/** A crashed layer (or background part) is a blocker, not a crashed QA run. */
const crashed = (layer: QaLayer, error: unknown): LayerResult => ({
  failures: [
    {
      layer,
      severity: 'blocker',
      message: `QA layer crashed: ${(error as Error).message}`,
      suspectedArea: `qa/${layer}`,
    },
  ],
});

/** Runs one layer's main part. */
async function runLayer(layer: Layer, context: QaContext): Promise<Outcome> {
  const startedAt = now();
  let result: LayerResult;
  try {
    result = await layer.run(context);
  } catch (error) {
    result = crashed(layer.name, error);
  }
  return { result, startedAt, durationMs: now() - startedAt };
}

export async function runQa(options: RunOptions): Promise<QaReport> {
  const start = now();
  const gameDir = resolve(options.gameDir);
  mkdirSync(options.workDir, { recursive: true });
  let browser: Promise<Browser> | undefined;
  const context: QaContext = {
    gameDir,
    gameId: basename(gameDir),
    workDir: resolve(options.workDir),
    metrics: { fps: 0, bundleKb: 0 },
    budgetSeconds: options.budgetSeconds ?? 120,
    chromium: () => (browser ??= chromium.launch()),
  };
  const failures: QaFailure[] = [];
  const layers: QaReport['layers'] = [];
  const stopOnBlocker = options.stopOnBlocker !== false;

  const manifest = checkManifest(gameDir);
  failures.push(...manifest.failures);
  if (manifest.manifest) context.manifest = manifest.manifest;
  const blockedFromStart = manifest.failures.length > 0 && stopOnBlocker;

  const names = options.layers.map((l) => l.name);
  /** The first layer (by position) with a blocker so far: no layer after it starts. */
  let blockedAt = blockedFromStart ? -1 : Infinity;
  const block = (index: number, result: LayerResult) => {
    if (stopOnBlocker && hasBlocker(result.failures)) blockedAt = Math.min(blockedAt, index);
  };
  /** Each layer's main part (what later layers wait for). */
  const done: Promise<Outcome | undefined>[] = [];
  /** Each layer's whole result, background part included (undefined: never started). */
  const outcomes: Promise<Outcome | undefined>[] = [];
  const prepared: Promise<unknown>[] = [];

  try {
    if (!blockedFromStart)
      for (const layer of options.layers)
        if (layer.prepare) prepared.push(layer.prepare(context).catch(() => undefined));

    options.layers.forEach((layer, index) => {
      const waitsFor = (layer.after ?? names.slice(0, index))
        .map((name) => names.indexOf(name))
        .filter((i) => i >= 0 && i < index);
      const main = (async (): Promise<Outcome | undefined> => {
        await Promise.all(waitsFor.map((i) => done[i]!));
        if (blockedAt < index) return undefined;
        const outcome = await runLayer(layer, context);
        block(index, outcome.result);
        return outcome;
      })();
      done.push(main);
    });
    // Background parts start once every timed layer after them is done.
    options.layers.forEach((layer, index) => {
      const timedAfter = options.layers
        .map((l, i) => (l.timed && i > index ? done[i] : undefined))
        .filter((p) => p !== undefined);
      outcomes.push(
        done[index]!.then(async (outcome) => {
          const later = outcome?.result.later;
          if (!outcome || !later) return outcome;
          await Promise.all(timedAfter);
          const result = await later().catch((error: unknown) => crashed(layer.name, error));
          block(index, result);
          return { ...outcome, result, durationMs: now() - outcome.startedAt };
        }),
      );
    });

    const settled = await Promise.all(outcomes);
    // The report, in order, as if the layers had run one by one.
    let stopped = blockedFromStart;
    options.layers.forEach((layer, index) => {
      const outcome = settled[index];
      if (stopped || !outcome) {
        layers.push({
          layer: layer.name,
          ran: false,
          pass: false,
          durationMs: 0,
          note: 'skipped after a blocker',
        });
        return;
      }
      const { result } = outcome;
      failures.push(...result.failures);
      layers.push({
        layer: layer.name,
        ran: true,
        pass: passes(result.failures),
        durationMs: Math.round(outcome.durationMs),
        ...(result.note !== undefined && { note: result.note }),
      });
      if (stopOnBlocker && hasBlocker(result.failures)) stopped = true;
    });
  } finally {
    // Nothing keeps writing to the work folder after QA returns.
    await Promise.all(prepared);
    if (browser) await (await browser.catch(() => undefined))?.close();
  }

  return {
    gameId: context.gameId,
    version: 1,
    pass: passes(failures),
    failures,
    metrics: { ...context.metrics, durationMs: Math.round(now() - start) },
    layers,
  };
}

export const LAYER_ORDER: readonly QaLayer[] = [
  'static',
  'smoke',
  'play',
  'fairness',
  'spec-match',
];
