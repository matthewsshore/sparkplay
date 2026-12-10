/**
 * `pnpm looks:steady [--run <benchmark/looks/... folder>] [--times 3] [--model <id>]`
 *
 * How steady the looks judge is: scores each game a looks run delivered several more times on
 * the same screenshots (QA's checkpoints) and the same spec, and writes how far the scores
 * spread (`benchmark/LOOKS-STEADY.md`). A bar of 7 only means something if the same game
 * doesn't score 5 one time and 7 the next. Needs the builds' folders on this machine
 * (`games/generated/.builds/<id>/` with `spec.json`) and a Claude key; about 3 cents a score.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { GameSpecSchema } from '@sparkplay/spec';
import { judgeSpecMatch, loadCheckpoints } from '@sparkplay/qa';
import { DEFAULT_MODEL, modelClient, NO_CREDENTIALS_MESSAGE, trackCost } from '@sparkplay/model';
import { deliveredAttempt } from './bench.js';
import type { BuildResult } from './build-loop.js';
import { looksRuns, type LooksRun } from './looks-bench.js';
import { repoRoot } from './manual.js';
import { libraryWords } from './models.js';
import { steadiness, steadyMarkdown, type SteadyGame } from './looks-steady.js';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    run: { type: 'string' },
    times: { type: 'string', default: '3' },
    model: { type: 'string', default: DEFAULT_MODEL },
  },
  strict: true,
});

const runDir = values.run ? join(repoRoot, values.run) : undefined;
const run: LooksRun | undefined = runDir
  ? (JSON.parse(readFileSync(join(runDir, 'results.json'), 'utf8')) as LooksRun)
  : looksRuns().at(-1);
if (!run) {
  console.error('No looks run found. Usage: pnpm looks:steady --run benchmark/looks/<folder>');
  process.exit(2);
}
const times = Math.max(1, Number(values.times));
const builds = join(repoRoot, 'games', 'generated', '.builds');
const judge = trackCost(modelClient(values.model));
const words = libraryWords();
const games: SteadyGame[] = [];
for (const entry of run.entries) {
  if (entry.score === null) continue;
  const dir = join(builds, entry.id);
  const specFile = join(dir, 'spec.json');
  const logFile = join(dir, 'build-log.json');
  if (!existsSync(specFile) || !existsSync(logFile)) {
    console.error(`${entry.id}: no spec.json or build log here, skipped`);
    continue;
  }
  const spec = GameSpecSchema.parse(JSON.parse(readFileSync(specFile, 'utf8')));
  const log = JSON.parse(readFileSync(logFile, 'utf8')) as Pick<BuildResult, 'attempts'>;
  const attempt = deliveredAttempt(log)?.attempt;
  const checkpoints = attempt ? loadCheckpoints(join(dir, `attempt-${attempt}`)) : [];
  if (checkpoints.length === 0) {
    console.error(`${entry.id}: no screenshots for the delivered attempt, skipped`);
    continue;
  }
  const scores: number[] = [];
  try {
    for (let i = 0; i < times; i++) {
      const judged = await judgeSpecMatch({
        spec,
        checkpoints,
        model: judge,
        looks: true,
        libraryWords: words,
      });
      if (judged.looks) scores.push(judged.looks.score);
    }
  } catch (error) {
    console.error(
      /authentication/i.test((error as Error).message)
        ? NO_CREDENTIALS_MESSAGE
        : `${entry.id}: ${(error as Error).message}`,
    );
    process.exit(2);
  }
  games.push({ id: entry.id, title: entry.title, first: entry.score, again: scores });
  console.error(`${entry.id.padEnd(18)} ${entry.score} then ${scores.join(', ')}`);
}
const from = runDir ? relative(repoRoot, runDir) : `benchmark/looks/${run.date}`;
writeFileSync(
  join(repoRoot, 'benchmark', 'LOOKS-STEADY.md'),
  steadyMarkdown(games, { from, times, date: new Date().toISOString().slice(0, 10) }),
);
const s = steadiness(games);
console.log(
  `${games.length} games scored ${times} more times: mean spread ${s.meanSpread.toFixed(1)}, ${s.moved} moved by 2 or more; the run's mean ${s.firstMean.toFixed(1)}, again ${s.againMean.toFixed(1)} (cost $${judge.costUsd.toFixed(2)}). Written: benchmark/LOOKS-STEADY.md`,
);
