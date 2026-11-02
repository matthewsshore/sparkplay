/** Runs QA on every mutation and measures how many it catches. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allLayers } from '../layers/index.js';
import type { QaLayer } from '../report.js';
import { runQa } from '../run.js';
import { MUTATIONS, type Mutation } from './mutations.js';
import { copyGame, removeCopies, repo } from './workspace.js';

export interface MutationResult {
  id: string;
  description: string;
  game: string;
  expectedLayer: QaLayer;
  caught: boolean;
  /** The first layer that reported a blocker or major failure. */
  caughtBy: QaLayer | null;
  firstFailure: string | null;
}

export async function runMutations(
  mutations: readonly Mutation[] = MUTATIONS,
  budgetSeconds = 30,
): Promise<MutationResult[]> {
  const results: MutationResult[] = [];
  try {
    for (const mutation of mutations) {
      const dir = copyGame(mutation.game);
      mutation.apply(dir);
      const report = await runQa({
        gameDir: dir,
        layers: allLayers(),
        workDir: join(dir, '.qa'),
        budgetSeconds,
      });
      const first = report.failures.find((f) => f.severity === 'blocker' || f.severity === 'major');
      results.push({
        id: mutation.id,
        description: mutation.description,
        game: mutation.game,
        expectedLayer: mutation.expectedLayer,
        caught: !report.pass,
        caughtBy: first?.layer ?? null,
        firstFailure: first?.message.slice(0, 140) ?? null,
      });
      console.error(
        `${report.pass ? 'MISSED' : 'caught'}  ${mutation.id}  (${first?.layer ?? '-'})`,
      );
      removeCopies();
    }
  } finally {
    removeCopies();
  }
  return results;
}

/** Writes the results as a Markdown page. */
export function resultsMarkdown(results: readonly MutationResult[], date: string): string {
  const caught = results.filter((r) => r.caught).length;
  const rate = ((caught / results.length) * 100).toFixed(0);
  const byLayer = new Map<string, { total: number; caught: number }>();
  for (const r of results) {
    const entry = byLayer.get(r.expectedLayer) ?? { total: 0, caught: 0 };
    entry.total++;
    if (r.caught) entry.caught++;
    byLayer.set(r.expectedLayer, entry);
  }
  const lines = [
    '# Mutation testing results',
    '',
    `Run on ${date} with \`pnpm qa:mutation\`: QA caught **${caught} of ${results.length} (${rate}%)** broken games. Phase 0 target: 95%.`,
    '',
    '| Expected layer | Caught |',
    '| --- | --- |',
    ...[...byLayer].map(([layer, e]) => `| ${layer} | ${e.caught} / ${e.total} |`),
    '',
    '| Mutation | Game | Expected layer | Result | First failure |',
    '| --- | --- | --- | --- | --- |',
    ...results.map(
      (r) =>
        `| ${r.id}: ${r.description} | ${r.game} | ${r.expectedLayer} | ${r.caught ? `caught (${r.caughtBy ?? ''})` : '**missed**'} | ${(r.firstFailure ?? '').replace(/\|/g, '\\|')} |`,
    ),
    '',
  ];
  return lines.join('\n');
}

export function saveResults(results: readonly MutationResult[], date: string): string {
  const dir = join(repo, 'docs', 'qa');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'mutation-results.md');
  writeFileSync(file, resultsMarkdown(results, date));
  return file;
}
