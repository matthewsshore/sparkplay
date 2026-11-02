/**
 * `pnpm pixel:sim [--only id,id] [--turns 8] [--model <id>]`: every benchmark idea becomes a
 * role-played kid talking to Pixel. Writes benchmark/PIXEL-RESULTS.md (full run) and raw
 * transcripts to benchmark/results/pixel-<date>.json. Needs ANTHROPIC_API_KEY.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { AnthropicModelClient, DEFAULT_MODEL } from '@sparkplay/model';
import { simMarkdown, simulate, summarizeSims, type Persona, type SimResult } from './simulate.js';

const root = join(import.meta.dirname, '..', '..', '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    only: { type: 'string' },
    turns: { type: 'string', default: '8' },
    model: { type: 'string', default: DEFAULT_MODEL },
  },
  strict: true,
});
const ideas = JSON.parse(readFileSync(join(root, 'benchmark/ideas/ideas.json'), 'utf8')) as {
  id: string;
  text: string;
  age: number;
  expect: 'build' | 'redirect';
}[];
const only = values.only?.split(',');
const personas: Persona[] = ideas
  .filter((i) => !only || only.includes(i.id))
  .map((i) => ({ id: i.id, idea: i.text, age: i.age, expect: i.expect }));
const model = new AnthropicModelClient(values.model);
const results: SimResult[] = [];
try {
  for (const persona of personas) {
    const result = await simulate({
      persona,
      pixel: model,
      kid: model,
      maxTurns: Number(values.turns),
    });
    results.push(result);
    console.error(`${result.outcome.padEnd(18)} ${result.id.padEnd(20)} ${result.turns} turns`);
  }
} catch (error) {
  const message = (error as Error).message;
  console.error(
    /authentication/i.test(message)
      ? 'No Claude credentials: set ANTHROPIC_API_KEY (or run `ant auth login`).'
      : `The simulator stopped: ${message}`,
  );
  process.exit(2);
}
const date = new Date().toISOString().slice(0, 10);
mkdirSync(join(root, 'benchmark/results'), { recursive: true });
writeFileSync(
  join(root, 'benchmark/results', `pixel-${date}.json`),
  `${JSON.stringify(results, null, 2)}\n`,
);
if (!only)
  writeFileSync(join(root, 'benchmark/PIXEL-RESULTS.md'), simMarkdown(results, date, values.model));
const s = summarizeSims(results);
console.log(
  `Ready ${s.ready} of ${s.buildable}; redirected ${s.redirected} of ${s.shouldRedirect}.`,
);
