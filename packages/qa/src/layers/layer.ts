import type { Browser } from 'playwright';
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
  /**
   * One Chromium for the whole QA run (launched on first use, closed by `runQa`). Layers given
   * no browser launch their own.
   */
  chromium?: () => Promise<Browser>;
}

export interface LayerResult {
  failures: QaFailure[];
  note?: string;
  /**
   * The rest of the layer, run in the background while later layers run (the Safari checks, the
   * type check): it returns the layer's whole result, which replaces this one. It starts once no
   * timed layer (`Layer.timed`) after this one is still to run. `failures` here must already hold
   * every blocker that is not in the background part's own checks; a blocker found in the
   * background skips the later layers, as if it had run first.
   */
  later?: () => Promise<LayerResult>;
}

export interface Layer {
  name: QaLayer;
  run(context: QaContext): Promise<LayerResult>;
  /**
   * The layers this one waits for (default: every layer before it). A layer whose layers are done
   * starts at once, alongside any other that is running.
   */
  after?: readonly QaLayer[];
  /**
   * Measures something in real time (smoke's speed check): earlier layers' background parts wait
   * until it is done. Give it `after` every layer before it, and no later layer `after` less
   * than it, so nothing runs alongside it.
   */
  timed?: boolean;
  /** Work to start as soon as the run starts (the test build), ahead of the layer itself. */
  prepare?(context: QaContext): Promise<unknown>;
}
