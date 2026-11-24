/**
 * The QA report: what the QA agent hands back to the coder agent. The format is fixed (see
 * TASKS.md); `layers` is extra detail for humans.
 */

export type QaLayer = 'static' | 'smoke' | 'play' | 'fairness' | 'spec-match';
export type Severity = 'blocker' | 'major' | 'minor';

export interface QaFailure {
  layer: QaLayer;
  severity: Severity;
  message: string;
  /** File path or block name most likely at fault. */
  suspectedArea: string;
  /** How to reproduce: the seed and a file with the input log. */
  replay?: { seed: number; inputLog: string };
  screenshots?: string[];
}

export interface QaReport {
  gameId: string;
  version: 1;
  pass: boolean;
  failures: QaFailure[];
  metrics: { fps: number; bundleKb: number; engineKb?: number; durationMs: number };
  /** Per-layer summary: did it run, pass, and how long it took. */
  layers: { layer: QaLayer; ran: boolean; pass: boolean; durationMs: number; note?: string }[];
}

/** A report passes when nothing is a blocker or major. */
export function passes(failures: readonly QaFailure[]): boolean {
  return !failures.some((f) => f.severity === 'blocker' || f.severity === 'major');
}
