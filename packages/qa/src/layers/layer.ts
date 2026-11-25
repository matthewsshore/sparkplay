import type { GameManifest } from '@sparkplay/spec';
import type { BotRun } from '../bots/browser-bot.js';
import type { QaFailure, QaLayer } from '../report.js';

/** What every layer gets. */
export interface QaContext {
  /** The game folder (with index.html, src/manifest.json, ...). */
  gameDir: string;
  gameId: string;
  /** Where layers may write files (screenshots, input logs, builds). */
  workDir: string;
  /** The validated manifest, once the manifest check passed. */
  manifest?: GameManifest;
  /** Metrics layers fill in. */
  metrics: { fps: number; bundleKb: number; engineKb?: number };
  /** Seconds each play layer may run (game time); smaller in tests. */
  budgetSeconds: number;
  /** The test build (made once, shared by the browser layers). */
  testBuildDir?: string;
  /** Bot runs from the play layer (the fairness layer reads them). */
  botRuns?: BotRun[];
}

export interface LayerResult {
  failures: QaFailure[];
  note?: string;
}

export interface Layer {
  name: QaLayer;
  run(context: QaContext): Promise<LayerResult>;
}
