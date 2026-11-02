/**
 * Crash and error reporting. Reports go to the console (dev), to the host app as a
 * `{ type: 'sparkplay:error', report }` message (the host can forward them to an endpoint;
 * games themselves never make network requests), and to an optional `onError` callback.
 */
import type { InputLogEntry } from './runtime/world.js';

export type ErrorSource = 'script' | 'loop' | 'window';

export interface ErrorReport {
  message: string;
  stack?: string;
  source: ErrorSource;
  /** The script function that threw (`(timer)` for a timer callback). */
  script?: string;
  game: string;
  sceneId: string;
  step: number;
  seed: number;
  /** The most recent input log entries, so the failure can be replayed. */
  inputLog: InputLogEntry[];
}

/** Most reports per run before the game stops stepping. */
export const MAX_ERRORS = 50;
/** How many input log entries a report keeps. */
export const REPORT_LOG_ENTRIES = 500;

export interface ReporterOptions {
  onError?: (report: ErrorReport) => void;
  /** Where to post the message (the parent frame), if the game runs in one. */
  parent?: { postMessage(message: unknown, targetOrigin: string): void } | undefined;
  console?: Pick<Console, 'error'>;
}

export interface GameInfo {
  game: string;
  sceneId: string;
  step: number;
  seed: number;
  inputLog: InputLogEntry[];
}

export class ErrorReporter {
  private count = 0;

  constructor(private readonly options: ReporterOptions = {}) {}

  /** Starts counting again (a new run: play again or a test restart). */
  reset(): void {
    this.count = 0;
  }

  /** True once too many errors were reported (the game should stop). */
  get tooMany(): boolean {
    return this.count >= MAX_ERRORS;
  }

  report(
    error: unknown,
    source: ErrorSource,
    info: GameInfo,
    script?: string,
  ): ErrorReport | undefined {
    if (this.tooMany) return undefined;
    this.count++;
    const err = error instanceof Error ? error : new Error(String(error));
    const report: ErrorReport = {
      message: err.message,
      ...(err.stack !== undefined && { stack: err.stack }),
      source,
      ...(script !== undefined && { script }),
      game: info.game,
      sceneId: info.sceneId,
      step: info.step,
      seed: info.seed,
      inputLog: info.inputLog.slice(-REPORT_LOG_ENTRIES),
    };
    const log = this.options.console ?? console;
    log.error(
      `Sparkplay error in ${script ? `script "${script}"` : source} at step ${report.step} (seed ${report.seed}): ${report.message}`,
    );
    this.options.parent?.postMessage({ type: 'sparkplay:error', report }, '*');
    this.options.onError?.(report);
    if (this.tooMany) log.error('Sparkplay: too many errors; the game stopped.');
    return report;
  }
}
