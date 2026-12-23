import { describe, expect, it } from 'vitest';
import {
  appSpendSql,
  benchmarkCredits,
  benchmarkSpend,
  monthBounds,
  monthlyBudgetUsd,
  monthSpend,
  readAppCredits,
  readAppSpend,
  spendBreakdown,
  spendLines,
} from './spend.js';

const history = [
  '# Benchmark history',
  '',
  '| Date | Commit | Run | Ideas | Passed | First try | False failures | Looks | Cost |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  '| 2026-11-30 | abc | looks | 15 | 14 | 12 | 1 | 5.4 | $9.00 |',
  '| 2026-12-02 | def | looks | 15 | 14 | 12 | 1 | 5.6 | $14.00 |',
  '| 2026-12-09 | ghi | looks | 15 | 13 | 12 | 1 | 5.6 | $15.50 |',
].join('\n');

describe('spend', () => {
  it('bounds a month in UTC, across the year end', () => {
    expect(monthBounds('2026-12')).toEqual({
      from: '2026-12-01T00:00:00.000Z',
      to: '2027-01-01T00:00:00.000Z',
    });
    expect(() => monthBounds("2026-12'; drop table builds; --")).toThrow();
    expect(() => appSpendSql('12-2026')).toThrow();
  });

  it('sums benchmark runs dated in the month', () => {
    expect(benchmarkSpend(history, '2026-12')).toEqual({ usd: 29.5, runs: 2 });
    expect(benchmarkSpend(history, '2026-10')).toEqual({ usd: 0, runs: 0 });
  });

  it('reads the budget from the environment, else the fallback, else $150', () => {
    expect(monthlyBudgetUsd({ SPARKPLAY_MONTHLY_BUDGET_USD: '90' }, 150)).toBe(90);
    expect(monthlyBudgetUsd({ SPARKPLAY_MONTHLY_BUDGET_USD: '-5' }, 120)).toBe(120);
    expect(monthlyBudgetUsd({})).toBe(150);
  });

  it("reads the app's spend by source, skipping unknown sources and zeros", async () => {
    const asked: string[] = [];
    const spend = await readAppSpend((sql) => {
      asked.push(sql);
      return Promise.resolve([
        { source: 'builds', usd: '40.5' },
        { source: 'background', usd: 0 },
        { source: 'pixel', usd: 1.25 },
        { source: 'pictures', usd: 2 },
        { source: 'mystery', usd: 9 },
      ]);
    }, '2026-12');
    expect(spend).toEqual({ builds: 40.5, pixel: 1.25, pictures: 2 });
    expect(asked[0]).toContain("'2026-12-01T00:00:00.000Z'");
    expect(asked[0]).toContain('model_spend');
  });

  it('warns from 80% of the budget', () => {
    const under = monthSpend({
      month: '2026-12',
      app: { builds: 100 },
      benchmarksUsd: 19.99,
      budgetUsd: 150,
    });
    expect(under.warning).toBe(false);
    expect(spendLines(under)).toEqual([
      '- 2026-12: $119.99 of the $150.00 budget (80%): builds $100.00, benchmarks $19.99.',
      "- 3D makers: none (the app's couldn't be read).",
    ]);
    const over = monthSpend({
      month: '2026-12',
      app: { builds: 100, pixel: 5 },
      benchmarksUsd: 15,
      budgetUsd: 150,
    });
    expect(over.warning).toBe(true);
    expect(spendBreakdown(over)).toBe('builds $100.00, benchmarks $15.00, Pixel $5.00');
    expect(spendLines(over)[1]).toBe(
      "- **Warning: 80% of the month's budget is spent** (alert at 80%).",
    );
  });

  it("counts the 3D makers' credits apart from the dollars", async () => {
    const made = [
      history,
      '',
      '## Make anything (roadmap D5)',
      '',
      '| Date | Commit | Ideas | Ludo credits | OpenAI and Claude |',
      '| --- | --- | --- | --- | --- |',
      '| 2026-11-30 | abc | 5 | 50 | $0.90 |',
      '| 2026-12-21 | def | 5 | 132 (balance), 146 counted | $0.90 |',
      '| 2026-12-22 | ghi | 5 | 132 | $0.90 |',
    ].join('\n');
    expect(benchmarkCredits(made, '2026-12')).toEqual({ ludo: 264 });
    expect(benchmarkCredits(history, '2026-12')).toEqual({});
    const asked: string[] = [];
    const appCredits = await readAppCredits((sql) => {
      asked.push(sql);
      return Promise.resolve([
        { maker: 'tripo', credits: 95 },
        { maker: 'ludo', credits: '32.5' },
        { maker: 'mystery', credits: 9 },
      ]);
    }, '2026-12');
    expect(appCredits).toEqual({ ludo: 32.5, tripo: 95 });
    expect(asked[0]).toContain("'2027-01-01T00:00:00.000Z'");
    const s = monthSpend({
      month: '2026-12',
      app: { builds: 10 },
      benchmarksUsd: 0,
      budgetUsd: 150,
      appCredits,
      benchmarkCredits: benchmarkCredits(made, '2026-12'),
    });
    expect(s.totalUsd).toBe(10);
    expect(spendLines(s)).toContain(
      '- 3D makers: Ludo 296.5 credits (264 in benchmarks), Tripo 95 credits.',
    );
  });

  it("says when the app's spend couldn't be read", () => {
    const s = monthSpend({ month: '2026-12', app: undefined, benchmarksUsd: 14, budgetUsd: 150 });
    expect(s.appRead).toBe(false);
    expect(spendLines(s)).toContain(
      "- App spend not counted: couldn't read the app's database here.",
    );
  });
});
