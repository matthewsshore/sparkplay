/**
 * `pnpm qa:flake [--runs 10] [--game <path> ...] [--out benchmark/FLAKE.md]`
 *
 * Runs the full QA several times on each game with nothing changed in between and writes which
 * checks and verdicts changed (`flake.ts`). With no `--game`, every reference game. Scenarios are
 * the ones saved in each game's `scenarios/` folder (frozen); QA here never calls a model.
 * The raw reports go to `benchmark/flake/<date>/`.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { flakeMarkdown, tallyRuns, type GameFlake } from './flake.js';
import { allLayers } from './layers/index.js';
import type { QaReport } from './report.js';
import { runQa } from './run.js';

const repo = resolve(import.meta.dirname, '..', '..', '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    runs: { type: 'string', default: '10' },
    game: { type: 'string', multiple: true },
    out: { type: 'string' },
  },
  strict: true,
});

const runs = Math.max(2, Number(values.runs));
const referenceDir = join(repo, 'games', 'reference');
const games =
  values.game?.map((g) => resolve(g)) ??
  readdirSync(referenceDir)
    .map((name) => join(referenceDir, name))
    .filter((dir) => statSync(dir).isDirectory());
const date = new Date().toISOString().slice(0, 10);
const rawDir = join(repo, 'benchmark', 'flake', date);
mkdirSync(rawDir, { recursive: true });
const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: repo })
  .toString()
  .trim();

const results: GameFlake[] = [];
for (const game of games) {
  const reports: QaReport[] = [];
  for (let run = 1; run <= runs; run++) {
    const workDir = join(game, '.qa-flake');
    rmSync(workDir, { recursive: true, force: true });
    const report = await runQa({ gameDir: game, layers: allLayers(), workDir });
    reports.push(report);
    console.error(
      `${basename(game)} run ${run}/${runs}: ${report.pass ? 'PASS' : 'FAIL'} (${report.failures.length} failures, ${(report.metrics.durationMs / 1000).toFixed(0)} s)`,
    );
    rmSync(workDir, { recursive: true, force: true });
  }
  writeFileSync(join(rawDir, `${basename(game)}.json`), `${JSON.stringify(reports, null, 1)}\n`);
  results.push(tallyRuns(reports));
}

const out = resolve(values.out ?? join(repo, 'benchmark', 'FLAKE.md'));
writeFileSync(
  out,
  flakeMarkdown(results, { date, commit, scenarios: "frozen (each game's saved scenarios)" }),
);
console.error(`Wrote ${out}`);
const flaky = results.filter((r) => r.flaky).length;
console.error(`${flaky} of ${results.length} games changed verdict between runs`);
