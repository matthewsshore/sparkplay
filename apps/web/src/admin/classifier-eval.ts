/**
 * Edit classifier evaluation: labelled change requests (benchmark/edits/edit-requests.json) run
 * through a classifier, scored by category. Runs are stored per classifier version so
 * instruction versions can be compared, like the Pixel simulator for prompts.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { desc, eq, inArray } from 'drizzle-orm';
import type { EditClassifier } from '@sparkplay/pixel';
import { APP_DIR, type Db } from '@/db/client';
import { promptRuns } from '@/db/schema';
import {
  CLASSIFIER,
  exampleSpecs,
  listPromptVersions,
  type PromptRun,
  type PromptVersion,
} from './prompts';

export const CATEGORIES = ['minor', 'extension', 'new-game', 'flagged'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface EditCase {
  id: string;
  game: string;
  request: string;
  expect: Category;
}

export interface EvalResult {
  id: string;
  request: string;
  expect: Category;
  got: string;
  summary: string;
}

export interface EvalSummary {
  total: number;
  correct: number;
  byCategory: Record<Category, { total: number; correct: number }>;
}

export function loadEditCases(root = join(APP_DIR, '..', '..')): EditCase[] {
  return JSON.parse(
    readFileSync(join(root, 'benchmark/edits/edit-requests.json'), 'utf8'),
  ) as EditCase[];
}

/** Runs every case through the classifier (against its example game, as launched). */
export async function evaluateClassifier(
  classify: EditClassifier,
  cases: EditCase[],
): Promise<{ summary: EvalSummary; results: EvalResult[] }> {
  const games = new Map(exampleSpecs().map((e) => [e.id, e.spec]));
  const results: EvalResult[] = [];
  for (const c of cases) {
    const spec = games.get(c.game);
    if (!spec) throw new Error(`Unknown example game "${c.game}" in case ${c.id}.`);
    let got: string;
    let summary: string;
    try {
      const r = await classify({ launch: spec, current: spec, request: c.request });
      got = r.category;
      summary = r.summary;
    } catch (error) {
      got = 'error';
      summary = (error as Error).message;
    }
    results.push({ id: c.id, request: c.request, expect: c.expect, got, summary });
  }
  const byCategory = Object.fromEntries(
    CATEGORIES.map((cat) => {
      const of = results.filter((r) => r.expect === cat);
      return [cat, { total: of.length, correct: of.filter((r) => r.got === cat).length }];
    }),
  ) as EvalSummary['byCategory'];
  return {
    summary: {
      total: results.length,
      correct: results.filter((r) => r.got === r.expect).length,
      byCategory,
    },
    results,
  };
}

export type EvalRun = PromptRun & { summary: EvalSummary; results: EvalResult[] };

/** Evaluates a classifier version and stores the run. */
export async function runClassifierEval(
  db: Db,
  version: PromptVersion,
  options: {
    classify: EditClassifier;
    model: 'dev' | 'real';
    cases?: EditCase[];
    cost?: () => number;
  },
): Promise<EvalRun> {
  const { summary, results } = await evaluateClassifier(
    options.classify,
    options.cases ?? loadEditCases(),
  );
  const [run] = await db
    .insert(promptRuns)
    .values({
      promptVersionId: version.id,
      model: options.model,
      summary,
      results,
      costUsd: options.cost?.() ?? 0,
    })
    .returning();
  return run as EvalRun;
}

/** Each classifier version with its latest evaluation. */
export async function classifierVersionsWithEval(
  db: Db,
): Promise<{ version: PromptVersion; run?: EvalRun }[]> {
  const versions = await listPromptVersions(db, CLASSIFIER);
  if (versions.length === 0) return [];
  const runs = await db
    .select()
    .from(promptRuns)
    .where(
      inArray(
        promptRuns.promptVersionId,
        versions.map((v) => v.id),
      ),
    )
    .orderBy(desc(promptRuns.createdAt));
  return versions.map((version) => {
    const run = runs.find((r) => r.promptVersionId === version.id);
    return { version, ...(run && { run: run as EvalRun }) };
  });
}

export async function getEvalRun(db: Db, id: string): Promise<EvalRun | undefined> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const [run] = await db.select().from(promptRuns).where(eq(promptRuns.id, id));
  return run as EvalRun | undefined;
}
