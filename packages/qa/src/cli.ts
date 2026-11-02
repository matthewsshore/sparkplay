/**
 * `pnpm qa --game <path> [--layers static,smoke] [--out report.json] [--budget 60]`
 *
 * Runs the QA agent on one game, prints the JSON report and exits 1 if it fails.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { allLayers } from './layers/index.js';
import { LAYER_ORDER, runQa } from './run.js';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    game: { type: 'string' },
    layers: { type: 'string' },
    out: { type: 'string' },
    work: { type: 'string' },
    budget: { type: 'string' },
  },
  strict: true,
});

if (!values.game) {
  console.error(
    'Usage: pnpm qa --game <path> [--layers static,smoke,...] [--out report.json] [--budget seconds]',
  );
  process.exit(2);
}

const wanted = values.layers ? values.layers.split(',').map((l) => l.trim()) : LAYER_ORDER;
const layers = allLayers().filter((l) => wanted.includes(l.name));
const report = await runQa({
  gameDir: values.game,
  layers,
  workDir: values.work ?? join(values.game, '.qa'),
  ...(values.budget !== undefined && { budgetSeconds: Number(values.budget) }),
});
const json = JSON.stringify(report, null, 2);
if (values.out) writeFileSync(values.out, `${json}\n`);
console.log(json);
process.exit(report.pass ? 0 : 1);
