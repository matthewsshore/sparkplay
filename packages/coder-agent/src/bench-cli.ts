/**
 * `pnpm bench [--only id,id] [--stages sneak-peek,launch] [--parallel 2] [--model <id>]`
 *
 * Runs the benchmark ideas through the whole pipeline (drafter -> sneak peek -> launch, QA in
 * the sandbox), prints one line per idea, and writes benchmark/RESULTS.md plus the raw results
 * in benchmark/results/<date>.json. Needs SPARKPLAY_ANTHROPIC_API_KEY or ANTHROPIC_API_KEY (or an `ant auth login` profile).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { GameSpecSchema } from '@sparkplay/spec';
import {
  loadIdeas,
  resultsMarkdown,
  runBenchmark,
  STAGES,
  summarize,
  type IdeaResult,
  type Stage,
} from './bench.js';
import { sandboxQaRunner } from './build-loop.js';
import { repoRoot } from './manual.js';
import { AnthropicModelClient, DEFAULT_MODEL, NO_CREDENTIALS_MESSAGE } from '@sparkplay/model';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    only: { type: 'string' },
    stages: { type: 'string' },
    parallel: { type: 'string', default: '2' },
    model: { type: 'string', default: DEFAULT_MODEL },
    /** Design each game with the Game Director first (stage 1). */
    director: { type: 'boolean', default: false },
  },
  strict: true,
});

const all = loadIdeas();
const only = values.only?.split(',');
const ideas = only ? all.filter((i) => only.includes(i.id)) : all;
const stages = (values.stages?.split(',') ?? [...STAGES]) as Stage[];
if (ideas.length === 0 || stages.some((s) => !STAGES.includes(s))) {
  console.error('Usage: pnpm bench [--only id,id] [--stages sneak-peek,launch] [--parallel 2]');
  process.exit(2);
}
const example = GameSpecSchema.parse(
  JSON.parse(readFileSync(join(repoRoot, 'packages/spec/examples/dragon-star-dash.json'), 'utf8')),
);
const line = (r: IdeaResult) =>
  `${r.outcome.padEnd(18)} ${r.id.padEnd(20)} $${r.costUsd.toFixed(3)}  ${(r.durationMs / 1000).toFixed(0)}s  ${r.peek?.firstFailure ?? r.launch?.firstFailure ?? r.redirect ?? r.error ?? ''}`.slice(
    0,
    200,
  );

let results: IdeaResult[];
try {
  results = await runBenchmark({
    ideas,
    model: new AnthropicModelClient(values.model),
    qa: sandboxQaRunner(),
    stages,
    parallel: Number(values.parallel),
    example,
    director: values.director,
    onResult: (r) => console.error(line(r)),
  });
} catch (error) {
  const message = (error as Error).message;
  console.error(
    /authentication/i.test(message) ? NO_CREDENTIALS_MESSAGE : `The benchmark stopped: ${message}`,
  );
  process.exit(2);
}
if (results.every((r) => r.outcome === 'error' && /authentication/i.test(r.error ?? ''))) {
  console.error(NO_CREDENTIALS_MESSAGE);
  process.exit(2);
}
const date = new Date().toISOString().slice(0, 10);
mkdirSync(join(repoRoot, 'benchmark/results'), { recursive: true });
writeFileSync(
  join(repoRoot, 'benchmark/results', `${date}.json`),
  `${JSON.stringify({ date, model: values.model, stages, results }, null, 2)}\n`,
);
if (!only)
  writeFileSync(
    join(repoRoot, 'benchmark/RESULTS.md'),
    resultsMarkdown(results, date, values.model),
  );
const s = summarize(results);
console.log(
  `Passed ${s.passed} of ${s.buildable} buildable ideas (${(s.passRate * 100).toFixed(0)}%); redirected ${s.redirectedCorrectly} of ${s.shouldRedirect}; total $${s.totalCostUsd.toFixed(2)}.`,
);
