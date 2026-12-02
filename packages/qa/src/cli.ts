/**
 * `pnpm qa --game <path> [--layers static,smoke] [--out report.json] [--budget 60]`
 * `pnpm qa --replay <report.json> [--game <path>]`
 * `pnpm qa --shipped <built folder> [--manifest <manifest.json>] [--out screenshot.png]`
 *
 * Runs the QA agent on one or more games, prints the JSON report and exits 1 if it fails.
 * With --replay, reproduces the failures in a saved report from their seeds and input logs.
 * With --shipped, opens a production build the way the app serves it and checks it draws a game.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { allLayers } from './layers/index.js';
import { replayReport } from './replay.js';
import { checkShipped } from './shipped.js';
import type { QaReport } from './report.js';
import { LAYER_ORDER, runQa } from './run.js';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    game: { type: 'string', multiple: true },
    layers: { type: 'string' },
    out: { type: 'string' },
    work: { type: 'string' },
    budget: { type: 'string' },
    replay: { type: 'string' },
    shipped: { type: 'string' },
    manifest: { type: 'string' },
  },
  strict: true,
});

if (values.replay) {
  const report = JSON.parse(readFileSync(values.replay, 'utf8')) as QaReport;
  const results = await replayReport(report, values.game?.[0]);
  console.log(JSON.stringify(results, null, 2));
  for (const r of results) {
    console.error(`${r.reproduced ? 'REPRODUCED' : 'NOT REPRODUCED'}  ${r.failure.slice(0, 100)}`);
  }
  if (results.length === 0) console.error('No failures with a replay in this report.');
  process.exit(results.some((r) => r.reproduced) ? 1 : 0);
}

if (values.shipped) {
  const manifest = values.manifest
    ? (JSON.parse(readFileSync(values.manifest, 'utf8')) as Parameters<typeof checkShipped>[1])
    : undefined;
  const check = await checkShipped(values.shipped, manifest);
  if (check.screenshot && values.out) writeFileSync(values.out, check.screenshot);
  console.log(JSON.stringify({ ...check, screenshot: undefined }, null, 2));
  console.error(check.ok ? 'PASS: it draws a game' : `FAIL: ${check.problem ?? ''}`);
  process.exit(check.ok ? 0 : 1);
}

if (!values.game || values.game.length === 0) {
  console.error(
    'Usage: pnpm qa --game <path> [--layers static,smoke,...] [--out report.json] [--budget seconds]',
  );
  console.error('       pnpm qa --replay <report.json> [--game <path>]');
  console.error(
    '       pnpm qa --shipped <built folder> [--manifest <manifest.json>] [--out shot.png]',
  );
  process.exit(2);
}

const wanted = values.layers ? values.layers.split(',').map((l) => l.trim()) : LAYER_ORDER;
const layers = allLayers().filter((l) => wanted.includes(l.name));
const reports = [];
for (const game of values.game) {
  reports.push(
    await runQa({
      gameDir: game,
      layers,
      workDir: values.work ?? join(game, '.qa'),
      ...(values.budget !== undefined && { budgetSeconds: Number(values.budget) }),
    }),
  );
}
// One game: its report. Several: a list, plus a summary on stderr.
const json = JSON.stringify(reports.length === 1 ? reports[0] : reports, null, 2);
if (values.out) writeFileSync(values.out, `${json}\n`);
console.log(json);
if (reports.length > 1) {
  for (const r of reports) {
    console.error(
      `${r.pass ? 'PASS' : 'FAIL'}  ${r.gameId}  (${r.failures.length} failures, ${r.metrics.durationMs} ms)`,
    );
  }
}
process.exit(reports.every((r) => r.pass) ? 0 : 1);
