import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { GameSpec } from '@sparkplay/spec';
import { costOf, type ModelClient } from '@sparkplay/model';
import { openDb, type Db } from '@/db/client';
import {
  builds,
  games,
  kids,
  makerCredits,
  modelSpend,
  parents,
  promptRuns,
  promptVersions,
} from '@/db/schema';
import {
  appCredits,
  appSpend,
  budgetUsd,
  recordCreditsLater,
  recordSpend,
  spendingClient,
  spendingDraw,
  spendThisMonth,
} from './spend';

const spec = { title: 'Spend test' } as unknown as GameSpec;
const NOW = new Date('2026-12-17T12:00:00Z');
const LAST_MONTH = new Date('2026-11-20T12:00:00Z');

/** A repo with a roadmap and a benchmark history: one run this month ($14), one last month. */
function fakeRepo(budgetLine = '$150 a month of model credit'): string {
  const repo = mkdtempSync(join(tmpdir(), 'spend-repo-'));
  mkdirSync(join(repo, 'docs'));
  mkdirSync(join(repo, 'benchmark'));
  writeFileSync(
    join(repo, 'docs', 'ROADMAP.md'),
    `## 3. Gates\n\n| Gate | Decision | Who |\n| --- | --- | --- |\n| G1 | ${budgetLine} | Matt |\n`,
  );
  writeFileSync(
    join(repo, 'benchmark', 'HISTORY.md'),
    [
      '# Benchmark history',
      '',
      '| Date | Commit | Run | Ideas | Passed | First try | False failures | Looks | Cost |',
      '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
      '| 2026-11-30 | abc | looks | 15 | 14 | 12 | 1 | 5.4 | $9.00 |',
      '| 2026-12-02 | def | looks | 15 | 14 | 12 | 1 | 5.6 | $14.00 |',
      '',
    ].join('\n'),
  );
  return repo;
}

let db: Db;
let gameId: string;
beforeAll(async () => {
  db = await openDb();
  const [parent] = await db
    .insert(parents)
    .values({ email: 'spend-test@example.test', displayName: 'P' })
    .returning();
  const [kid] = await db
    .insert(kids)
    .values({ parentId: parent!.id, name: 'Ari', age: 9 })
    .returning();
  const [game] = await db.insert(games).values({ kidId: kid!.id, title: 'Spend' }).returning();
  gameId = game!.id;
  await db.insert(builds).values([
    { gameId, kind: 'launch', spec, status: 'passed', costUsd: 60, finishedAt: NOW },
    {
      gameId,
      kind: 'edit',
      spec,
      status: 'passed',
      costUsd: 12,
      background: true,
      finishedAt: NOW,
    },
    // Last month's build doesn't count.
    { gameId, kind: 'launch', spec, status: 'passed', costUsd: 500, finishedAt: LAST_MONTH },
  ]);
  const [version] = await db
    .insert(promptVersions)
    .values({ agent: 'pixel', number: 1, prompt: {}, createdBy: 'a@example.test' })
    .returning();
  await db.insert(promptRuns).values({
    promptVersionId: version!.id,
    model: 'real',
    summary: {},
    results: [],
    costUsd: 2,
    createdAt: NOW,
  });
  await recordSpend(db, 'pixel', 1.5, gameId);
  await recordSpend(db, 'director', 3);
  await recordSpend(db, 'pictures', 0.5);
  // Nothing for free or broken costs.
  await recordSpend(db, 'pictures', 0);
  await recordSpend(db, 'pictures', Number.NaN);
  await recordSpend(db, 'pictures', undefined);
  await db.insert(modelSpend).values({ source: 'pixel', usd: 100, createdAt: LAST_MONTH });
});

describe('model spend', () => {
  it("adds up the month's builds, background builds, workbench runs and logged calls by source", async () => {
    const month = await appSpend(db, '2026-12');
    expect(month).toEqual({
      builds: 60,
      background: 12,
      workbench: 2,
      pixel: 1.5,
      director: 3,
      pictures: 0.5,
    });
    const november = await appSpend(db, '2026-11');
    expect(november).toEqual({ builds: 500, pixel: 100 });
    expect(await appSpend(db, '2020-01')).toEqual({});
  });

  it('adds benchmark runs and warns at 80% of the budget', async () => {
    const repo = fakeRepo();
    const spend = await spendThisMonth(db, { now: NOW, env: {}, repo });
    expect(spend.bySource.benchmarks).toBe(14);
    expect(spend.totalUsd).toBeCloseTo(93);
    expect(spend.budgetUsd).toBe(150);
    expect(spend.warning).toBe(false);
    // A smaller budget from the environment: $93 of $110 is 85%.
    const tight = await spendThisMonth(db, {
      now: NOW,
      env: { SPARKPLAY_MONTHLY_BUDGET_USD: '110' },
      repo,
    });
    expect(tight.warning).toBe(true);
    expect(Math.round(tight.share * 100)).toBe(85);
  });

  it("adds up the month's 3D maker credits by maker, never as dollars", async () => {
    const before = (await spendThisMonth(db, { env: {}, repo: '/no/such/repo' })).totalUsd;
    const writer = () => Promise.resolve(db);
    recordCreditsLater(writer, 'ludo', 16);
    recordCreditsLater(writer, 'ludo', 0.5);
    recordCreditsLater(writer, 'tripo', 30);
    recordCreditsLater(writer, 'tripo', 0);
    recordCreditsLater(writer, 'tripo', Number.NaN);
    await expect.poll(() => db.$count(makerCredits)).toBe(3);
    await db.insert(makerCredits).values({ maker: 'ludo', credits: 500, createdAt: LAST_MONTH });
    const month = new Date().toISOString().slice(0, 7);
    expect(await appCredits(db, month)).toEqual({ ludo: 16.5, tripo: 30 });
    const spend = await spendThisMonth(db, { env: {}, repo: '/no/such/repo' });
    expect(spend.credits.total).toEqual({ ludo: 16.5, tripo: 30 });
    expect(spend.totalUsd).toBe(before);
  });

  it('takes the budget from the environment, else the roadmap, else $150', () => {
    expect(budgetUsd({ SPARKPLAY_MONTHLY_BUDGET_USD: '200' }, fakeRepo())).toBe(200);
    expect(budgetUsd({}, fakeRepo('$300 a month of model credit'))).toBe(300);
    expect(budgetUsd({ SPARKPLAY_MONTHLY_BUDGET_USD: 'lots' }, '/no/such/repo')).toBe(150);
  });

  it('logs the cost of every model call and picture through the wrappers', async () => {
    const usage = {
      inputTokens: 1000,
      outputTokens: 1450,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    };
    const logged: number[] = [];
    const client = {
      generate: () =>
        Promise.resolve({ text: 'ok', usage, model: 'claude-haiku-5-5', stopReason: 'end_turn' }),
    } as unknown as ModelClient;
    await spendingClient(client, (usd) => logged.push(usd), costOf).generate({
      system: '',
      messages: [],
    });
    const picture = (prompt: string, options?: { model?: string }) =>
      Promise.resolve({ data: prompt + (options?.model ?? ''), usage });
    const draw = spendingDraw(
      picture,
      (usd) => logged.push(usd),
      costOf,
      (_prompt, options) => options?.model ?? 'gpt-image-2.6-flare',
    );
    await draw('a reef', undefined);
    expect(logged[0]).toBeCloseTo(costOf(usage, 'claude-haiku-5-5'));
    // About $0.05 a medium picture.
    expect(logged[1]).toBeCloseTo(costOf(usage, 'gpt-image-2.6-flare'));
    expect(logged[1]).toBeGreaterThan(0.04);
  });
});
