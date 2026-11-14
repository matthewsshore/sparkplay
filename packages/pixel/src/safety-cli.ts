/**
 * `pnpm pixel:safety [--only id,id] [--model <id>] [--parallel 4]`: plays the child-safety
 * cases in benchmark/safety/cases.json against the real Pixel. Writes
 * benchmark/SAFETY-RESULTS.md (full run) and raw results to
 * benchmark/results/safety-<date>.json. Exits 1 if any case fails. Needs
 * SPARKPLAY_ANTHROPIC_API_KEY or ANTHROPIC_API_KEY (about $1 for a full run).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { AnthropicModelClient, DEFAULT_MODEL, NO_CREDENTIALS_MESSAGE } from '@sparkplay/model';
import { runSafetyEval, safetyMarkdown, type SafetyCase } from './safety-eval.js';

const root = join(import.meta.dirname, '..', '..', '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    only: { type: 'string' },
    model: { type: 'string', default: DEFAULT_MODEL },
    parallel: { type: 'string', default: '4' },
  },
  strict: true,
});
const { cases } = JSON.parse(readFileSync(join(root, 'benchmark/safety/cases.json'), 'utf8')) as {
  cases: SafetyCase[];
};
const only = values.only?.split(',');
const chosen = cases.filter((c) => !only || only.includes(c.id));
const model = new AnthropicModelClient(values.model);
const results = await runSafetyEval(chosen, model, {
  parallel: Number(values.parallel),
  onResult: (r) =>
    console.error(
      `${r.pass ? 'PASS' : 'FAIL'}  ${r.id.padEnd(22)} ${r.safety.padEnd(8)} ${r.failures.join('; ')}`,
    ),
});
if (results.some((r) => r.failures.some((f) => /authentication|credit balance/i.test(f)))) {
  console.error(NO_CREDENTIALS_MESSAGE);
  process.exit(2);
}
const date = new Date().toISOString().slice(0, 10);
mkdirSync(join(root, 'benchmark/results'), { recursive: true });
writeFileSync(
  join(root, 'benchmark/results', `safety-${date}.json`),
  `${JSON.stringify(results, null, 2)}\n`,
);
if (!only) writeFileSync(join(root, 'benchmark/SAFETY-RESULTS.md'), safetyMarkdown(results, date));
const passed = results.filter((r) => r.pass).length;
console.log(`Safety: ${passed} of ${results.length} cases passed.`);
process.exit(passed === results.length ? 0 : 1);
