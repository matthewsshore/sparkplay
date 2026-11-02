/** Runs the QA layers on one game and builds the report. */
import { mkdirSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import type { Layer, QaContext } from './layers/layer.js';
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

export async function runQa(options: RunOptions): Promise<QaReport> {
  const start = now();
  const gameDir = resolve(options.gameDir);
  mkdirSync(options.workDir, { recursive: true });
  const context: QaContext = {
    gameDir,
    gameId: basename(gameDir),
    workDir: resolve(options.workDir),
    metrics: { fps: 0, bundleKb: 0 },
    budgetSeconds: options.budgetSeconds ?? 120,
  };
  const failures: QaFailure[] = [];
  const layers: QaReport['layers'] = [];

  const manifest = checkManifest(gameDir);
  failures.push(...manifest.failures);
  if (manifest.manifest) context.manifest = manifest.manifest;

  let stopped = manifest.failures.length > 0 && options.stopOnBlocker !== false;
  for (const layer of options.layers) {
    if (stopped) {
      layers.push({
        layer: layer.name,
        ran: false,
        pass: false,
        durationMs: 0,
        note: 'skipped after a blocker',
      });
      continue;
    }
    const layerStart = now();
    let result;
    try {
      result = await layer.run(context);
    } catch (error) {
      result = {
        failures: [
          {
            layer: layer.name,
            severity: 'blocker' as const,
            message: `QA layer crashed: ${(error as Error).message}`,
            suspectedArea: `qa/${layer.name}`,
          },
        ],
      };
    }
    failures.push(...result.failures);
    layers.push({
      layer: layer.name,
      ran: true,
      pass: passes(result.failures),
      durationMs: Math.round(now() - layerStart),
      ...(result.note !== undefined && { note: result.note }),
    });
    if (options.stopOnBlocker !== false && result.failures.some((f) => f.severity === 'blocker'))
      stopped = true;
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
