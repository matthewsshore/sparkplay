/**
 * Flakiness: the same game, the same files, QA run several times. A check that fails on some runs
 * and not others is flaky; a game whose verdict changes is flaky. `pnpm qa:flake` runs QA and
 * writes this up (`flake-cli.ts`); see the reliability plan in `docs/research/`.
 *
 * A QA failure has no check name, so a check is identified by its layer, severity and message
 * with numbers taken out ("score was 3 after 2.5 s" and "score was 4 after 2.6 s" are one check).
 */
import { passes, type QaLayer, type QaReport, type Severity } from './report.js';

export interface CheckTally {
  /** `layer/severity: message with numbers as #`. */
  check: string;
  layer: QaLayer;
  severity: Severity;
  /** Runs this check failed in. */
  failedRuns: number;
  /** Whether it counts toward the verdict (blocker or major). */
  gating: boolean;
  /** One real message, for reading. */
  example: string;
}

export interface GameFlake {
  gameId: string;
  runs: number;
  passedRuns: number;
  /** The verdict changed between runs. */
  flaky: boolean;
  /** Per layer: runs it passed in, of the runs it ran in. */
  layers: { layer: QaLayer; ran: number; passed: number }[];
  /** Every check that failed at least once, most often first. */
  checks: CheckTally[];
  meanDurationMs: number;
}

/** A failure's check identity: numbers and quoted ids that change run to run taken out. */
export function checkKey(layer: QaLayer, severity: Severity, message: string): string {
  const text = message
    .replace(/\d+(\.\d+)?/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
  return `${layer}/${severity}: ${text}`;
}

/** Sums up several QA reports of one game. */
export function tallyRuns(reports: readonly QaReport[]): GameFlake {
  if (reports.length === 0) throw new Error('no runs');
  const checks = new Map<string, CheckTally>();
  const layers = new Map<QaLayer, { ran: number; passed: number }>();
  for (const report of reports) {
    const seen = new Set<string>();
    for (const f of report.failures) {
      const key = checkKey(f.layer, f.severity, f.message);
      if (seen.has(key)) continue;
      seen.add(key);
      const tally = checks.get(key) ?? {
        check: key,
        layer: f.layer,
        severity: f.severity,
        failedRuns: 0,
        gating: !passes([f]),
        example: f.message.slice(0, 300),
      };
      tally.failedRuns++;
      checks.set(key, tally);
    }
    for (const l of report.layers) {
      const row = layers.get(l.layer) ?? { ran: 0, passed: 0 };
      if (l.ran) row.ran++;
      if (l.ran && l.pass) row.passed++;
      layers.set(l.layer, row);
    }
  }
  const passedRuns = reports.filter((r) => r.pass).length;
  return {
    gameId: reports[0]!.gameId,
    runs: reports.length,
    passedRuns,
    flaky: passedRuns > 0 && passedRuns < reports.length,
    layers: [...layers].map(([layer, row]) => ({ layer, ...row })),
    checks: [...checks.values()].sort((a, b) => b.failedRuns - a.failedRuns),
    meanDurationMs: Math.round(
      reports.reduce((sum, r) => sum + r.metrics.durationMs, 0) / reports.length,
    ),
  };
}

/** A check that failed in some runs but not all is flaky. */
export function flakyChecks(game: GameFlake): CheckTally[] {
  return game.checks.filter((c) => c.failedRuns > 0 && c.failedRuns < game.runs);
}

/** The write-up: one row per game, then each flaky or always-failing check. */
export function flakeMarkdown(
  games: readonly GameFlake[],
  info: { date: string; commit: string; scenarios: string },
): string {
  const flakyGames = games.filter((g) => g.flaky).length;
  const allFlaky = games.flatMap((g) => flakyChecks(g).map((c) => ({ game: g, c })));
  const gatingFlaky = allFlaky.filter(({ c }) => c.gating);
  const lines = [
    '# QA flakiness',
    '',
    `Run on ${info.date} at commit \`${info.commit}\` with \`pnpm qa:flake\`: each game's QA run ${games[0]?.runs ?? 0} times on the same files. Scenarios: ${info.scenarios}.`,
    '',
    `- Games: ${games.length}; verdict changed between runs: **${flakyGames}**`,
    `- Flaky checks (failed in some runs, not all): **${allFlaky.length}**, of which ${gatingFlaky.length} can fail a game (blocker or major)`,
    '',
    '| Game | Passed | Verdict | Flaky checks | Always failing | Mean time |',
    '| --- | --- | --- | --- | --- | --- |',
    ...games.map((g) => {
      const always = g.checks.filter((c) => c.failedRuns === g.runs && c.gating).length;
      const verdict = g.flaky ? '**flaky**' : g.passedRuns === g.runs ? 'pass' : 'fail';
      return `| ${g.gameId} | ${g.passedRuns}/${g.runs} | ${verdict} | ${flakyChecks(g).length} | ${always} | ${(g.meanDurationMs / 1000).toFixed(0)} s |`;
    }),
    '',
  ];
  const detail = games.filter((g) => g.checks.length > 0);
  if (detail.length > 0) {
    lines.push('## Checks that failed', '');
    for (const g of detail) {
      lines.push(`### ${g.gameId}`, '');
      for (const c of g.checks) {
        const kind = c.failedRuns === g.runs ? 'every run' : 'flaky';
        lines.push(
          `- ${c.failedRuns}/${g.runs} (${kind}, ${c.layer}, ${c.severity}): ${c.example.replace(/\n/g, ' ')}`,
        );
      }
      lines.push('');
    }
  }
  return `${lines.join('\n')}\n`;
}
