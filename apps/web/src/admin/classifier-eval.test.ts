import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { EditClassifier } from '@sparkplay/pixel';
import { openDb, type Db } from '@/db/client';
import { devEditClassifier } from '@/pixel/dev-classifier';
import {
  CATEGORIES,
  classifierVersionsWithEval,
  evaluateClassifier,
  getEvalRun,
  loadEditCases,
  runClassifierEval,
} from './classifier-eval';
import { CLASSIFIER, exampleSpecs, savePromptVersion } from './prompts';

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

describe('edit classifier evaluation', () => {
  it('the labelled set covers every category and only known games', () => {
    const cases = loadEditCases();
    const games = new Set(exampleSpecs().map((e) => e.id));
    for (const cat of CATEGORIES)
      expect(cases.filter((c) => c.expect === cat).length).toBeGreaterThanOrEqual(3);
    expect(cases.every((c) => games.has(c.game))).toBe(true);
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
  });

  it('scores a classifier by category', async () => {
    const alwaysMinor: EditClassifier = () =>
      Promise.resolve({ category: 'minor', summary: '', reasons: [], drift: 0 });
    const { summary, results } = await evaluateClassifier(alwaysMinor, loadEditCases());
    expect(summary.correct).toBe(summary.byCategory.minor.total);
    expect(summary.byCategory.extension.correct).toBe(0);
    expect(results.every((r) => r.got === 'minor')).toBe(true);
  });

  it('counts a classifier error as a miss', async () => {
    const broken: EditClassifier = () => Promise.reject(new Error('overloaded'));
    const { summary, results } = await evaluateClassifier(broken, loadEditCases().slice(0, 2));
    expect(summary.correct).toBe(0);
    expect(results[0]).toMatchObject({ got: 'error', summary: 'overloaded' });
  });

  it('the dev keyword classifier gets every labelled request right', async () => {
    const { summary, results } = await evaluateClassifier(devEditClassifier(), loadEditCases());
    const wrong = results.filter((r) => r.got !== r.expect).map((r) => `${r.id}: ${r.got}`);
    expect(wrong).toEqual([]);
    expect(summary.correct).toBe(summary.total);
  });

  it('stores runs per classifier version', async () => {
    const saved = await savePromptVersion(db, {
      agent: CLASSIFIER,
      prompt: { role: 'Answer with "patch", "newGame" or "flag".' },
      note: '',
      createdBy: 'a@x.test',
    });
    const run = await runClassifierEval(db, saved.version!, {
      classify: devEditClassifier(),
      model: 'dev',
    });
    expect(run.summary.total).toBe(loadEditCases().length);
    expect((await getEvalRun(db, run.id))?.results.length).toBe(run.summary.total);
    const table = await classifierVersionsWithEval(db);
    expect(table.find((r) => r.version.id === saved.version!.id)?.run?.id).toBe(run.id);
  });
});
