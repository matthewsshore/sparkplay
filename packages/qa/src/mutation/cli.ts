/** `pnpm qa:mutation [--only id,id]`: breaks reference games in many ways and measures QA's catch rate. */
import { parseArgs } from 'node:util';
import { MUTATIONS } from './mutations.js';
import { runMutations, saveResults } from './run.js';

const { values } = parseArgs({
  options: { only: { type: 'string' }, budget: { type: 'string' } },
  strict: true,
});
const only = values.only?.split(',');
const list = only ? MUTATIONS.filter((m) => only.includes(m.id)) : MUTATIONS;
const results = await runMutations(list, values.budget ? Number(values.budget) : 30);
const caught = results.filter((r) => r.caught).length;
console.log(
  `QA caught ${caught} of ${results.length} (${((caught / results.length) * 100).toFixed(0)}%).`,
);
if (!only) console.log(`Results: ${saveResults(results, new Date().toISOString().slice(0, 10))}`);
