/**
 * Model spend against the monthly budget (roadmap gate G1, red flag "spend reaches 80% of the
 * month's budget"): every Claude and OpenAI dollar the web app logs (builds, background builds,
 * Pixel, the Game Director, pictures, the prompt workbench) plus benchmark runs in
 * `benchmark/HISTORY.md`, summed over one calendar month (UTC). Shared by `/admin` and the chief
 * of staff's brief so both show the same figure. The 3D makers' credits (Ludo, Tripo) are summed
 * the same way but kept apart: they are credits, not dollars, and don't count against the budget.
 */
import { historyRows, tableAfter } from './weekly-brief.js';
import type { Query } from './trust-and-safety.js';

/** Where money went. The app logs the first six; benchmarks come from `benchmark/HISTORY.md`. */
export const SPEND_SOURCES = [
  'builds',
  'background',
  'pixel',
  'director',
  'pictures',
  'workbench',
  'benchmarks',
] as const;
export type SpendSource = (typeof SPEND_SOURCES)[number];

/** Sources the app writes to its spend log (`model_spend`); builds and the workbench have their own tables. */
export const LOGGED_SOURCES = ['pixel', 'director', 'pictures', 'workbench'] as const;
export type LoggedSource = (typeof LOGGED_SOURCES)[number];

export const SPEND_LABELS: Record<SpendSource, string> = {
  builds: 'builds',
  background: 'background builds',
  pixel: 'Pixel',
  director: 'Director',
  pictures: 'pictures',
  workbench: 'prompt workbench',
  benchmarks: 'benchmarks',
};

/** The 3D makers, whose use is counted in their own credits. */
export const MAKERS = ['ludo', 'tripo'] as const;
export type Maker = (typeof MAKERS)[number];
export type MakerCredits = Partial<Record<Maker, number>>;
export const MAKER_LABELS: Record<Maker, string> = { ludo: 'Ludo', tripo: 'Tripo' };

export const DEFAULT_MONTHLY_BUDGET_USD = 150;
/** The share of the budget that raises the warning (roadmap section 4). */
export const BUDGET_WARN_AT = 0.8;

/** `SPARKPLAY_MONTHLY_BUDGET_USD`, else the roadmap's G1 figure, else $150. */
export function monthlyBudgetUsd(
  env: Record<string, string | undefined> = process.env,
  fallback?: number,
): number {
  const set = Number(env.SPARKPLAY_MONTHLY_BUDGET_USD);
  if (env.SPARKPLAY_MONTHLY_BUDGET_USD && Number.isFinite(set) && set > 0) return set;
  return fallback ?? DEFAULT_MONTHLY_BUDGET_USD;
}

/** `YYYY-MM` (UTC) of a date. */
export function monthOf(date: Date | string): string {
  return (typeof date === 'string' ? date : date.toISOString()).slice(0, 7);
}

/** The month's first instant and the next month's, as ISO strings (UTC). */
export function monthBounds(month: string): { from: string; to: string } {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) throw new Error(`Not a month: ${month}`);
  const year = Number(m[1]);
  const index = Number(m[2]) - 1;
  return {
    from: new Date(Date.UTC(year, index, 1)).toISOString(),
    to: new Date(Date.UTC(year, index + 1, 1)).toISOString(),
  };
}

/** Benchmark runs in `benchmark/HISTORY.md` dated in the month, in dollars. */
export function benchmarkSpend(history: string, month: string): { usd: number; runs: number } {
  const rows = historyRows(history).filter((r) => r.date.startsWith(month));
  return { usd: rows.reduce((n, r) => n + (r.costUsd ?? 0), 0), runs: rows.length };
}

/**
 * Ludo credits of the "Make anything" benchmark runs (`pnpm bench:made`) dated in the month, from
 * their own table in `benchmark/HISTORY.md`. Tripo test runs aren't in that file.
 */
export function benchmarkCredits(history: string, month: string): MakerCredits {
  const at = history.search(/^## Make anything/m);
  if (at === -1) return {};
  const header =
    history
      .slice(at)
      .split('\n')
      .find((l) => l.startsWith('|')) ?? '';
  const column = header
    .split('|')
    .slice(1)
    .findIndex((c) => c.trim() === 'Ludo credits');
  if (column === -1) return {};
  const ludo = tableAfter(history, /^## Make anything/)
    .filter(([date = '']) => date.startsWith(month))
    // "132 (balance), 146 counted": the first figure is Ludo's own.
    .reduce((n, row) => n + Number(/\d+(\.\d+)?/.exec(row[column] ?? '')?.[0] ?? 0), 0);
  return ludo > 0 ? { ludo } : {};
}

/** The app's 3D maker credits in a month, by maker (makers with none are left out). */
export async function readAppCredits(query: Query, month: string): Promise<MakerCredits> {
  const { from, to } = monthBounds(month);
  const rows = await query(
    `select maker, coalesce(sum(credits), 0) as credits from maker_credits where created_at >= '${from}' and created_at < '${to}' group by maker`,
  );
  const out: MakerCredits = {};
  for (const maker of MAKERS) {
    const credits = Number(rows.find((r) => r.maker === maker)?.credits ?? 0);
    if (credits > 0) out[maker] = credits;
  }
  return out;
}

/** The SQL that sums the app's logged spend in a month, by source (`month` checked first). */
export function appSpendSql(month: string): string {
  const { from, to } = monthBounds(month);
  const range = (col: string) => `${col} >= '${from}' and ${col} < '${to}'`;
  return `select case when background then 'background' else 'builds' end as source, coalesce(sum(cost_usd), 0) as usd
  from builds where ${range('coalesce(finished_at, created_at)')} group by 1
union all
select 'workbench', coalesce(sum(cost_usd), 0) from prompt_runs where ${range('created_at')}
union all
select source, coalesce(sum(usd), 0) from model_spend where ${range('created_at')} group by source`;
}

/** The app's spend in a month, by source (sources with none are left out). */
export async function readAppSpend(
  query: Query,
  month: string,
): Promise<Partial<Record<SpendSource, number>>> {
  const out: Partial<Record<SpendSource, number>> = {};
  for (const row of await query(appSpendSql(month))) {
    const source = String(row.source);
    const usd = Number(row.usd);
    if (!(SPEND_SOURCES as readonly string[]).includes(source) || !Number.isFinite(usd)) continue;
    if (usd > 0) out[source as SpendSource] = (out[source as SpendSource] ?? 0) + usd;
  }
  return out;
}

export interface MonthSpend {
  month: string;
  bySource: Partial<Record<SpendSource, number>>;
  totalUsd: number;
  budgetUsd: number;
  /** Total over budget (0.8 is 80%). */
  share: number;
  /** At or past `BUDGET_WARN_AT` of the budget. */
  warning: boolean;
  /** False when the app's spend couldn't be read (no database here): only benchmarks count. */
  appRead: boolean;
  /** 3D maker credits used in the month, in all and in benchmark runs alone. */
  credits: { total: MakerCredits; benchmarks: MakerCredits; appRead: boolean };
}

/** One month's spend from the app's figures (undefined: not readable) and the benchmarks'. */
export function monthSpend(input: {
  month: string;
  app: Partial<Record<SpendSource, number>> | undefined;
  benchmarksUsd: number;
  budgetUsd: number;
  /** The app's 3D maker credits (undefined: not readable) and the benchmarks'. */
  appCredits?: MakerCredits | undefined;
  benchmarkCredits?: MakerCredits;
}): MonthSpend {
  const bySource: Partial<Record<SpendSource, number>> = { ...input.app };
  if (input.benchmarksUsd > 0) bySource.benchmarks = input.benchmarksUsd;
  const totalUsd = Object.values(bySource).reduce((n, v) => n + (v ?? 0), 0);
  const benchmarks = input.benchmarkCredits ?? {};
  const total: MakerCredits = {};
  for (const maker of MAKERS) {
    const credits = (input.appCredits?.[maker] ?? 0) + (benchmarks[maker] ?? 0);
    if (credits > 0) total[maker] = credits;
  }
  const share = input.budgetUsd > 0 ? totalUsd / input.budgetUsd : 0;
  return {
    month: input.month,
    bySource,
    totalUsd,
    budgetUsd: input.budgetUsd,
    share,
    warning: share >= BUDGET_WARN_AT,
    appRead: input.app !== undefined,
    credits: { total, benchmarks, appRead: input.appCredits !== undefined },
  };
}

const dollars = (n: number) => `$${n.toFixed(2)}`;

/** "builds $12.00, Pixel $1.50, ..." biggest first (empty when nothing was spent). */
export function spendBreakdown(s: MonthSpend): string {
  return SPEND_SOURCES.filter((k) => (s.bySource[k] ?? 0) > 0)
    .sort((a, b) => (s.bySource[b] ?? 0) - (s.bySource[a] ?? 0))
    .map((k) => `${SPEND_LABELS[k]} ${dollars(s.bySource[k]!)}`)
    .join(', ');
}

/** "Ludo 296.5 credits (264 in benchmarks), Tripo 95 credits", or "none". */
export function creditsBreakdown({ credits }: MonthSpend): string {
  const amount = (n: number) => String(Math.round(n * 10) / 10);
  return (
    MAKERS.filter((m) => credits.total[m])
      .map((m) => {
        const bench = credits.benchmarks[m];
        return `${MAKER_LABELS[m]} ${amount(credits.total[m]!)} credits${bench ? ` (${amount(bench)} in benchmarks)` : ''}`;
      })
      .join(', ') || 'none'
  );
}

/** The month's spend in a few lines of Markdown (the brief's "Money spent"). */
export function spendLines(s: MonthSpend): string[] {
  const breakdown = spendBreakdown(s);
  return [
    `- ${s.month}: ${dollars(s.totalUsd)} of the ${dollars(s.budgetUsd)} budget (${Math.round(100 * s.share)}%)${breakdown ? `: ${breakdown}` : ''}.`,
    ...(s.warning
      ? [
          `- **Warning: ${Math.round(100 * s.share)}% of the month's budget is spent** (alert at ${Math.round(100 * BUDGET_WARN_AT)}%).`,
        ]
      : []),
    `- 3D makers: ${creditsBreakdown(s)}${s.appRead && !s.credits.appRead ? " (the app's couldn't be read)" : ''}.`,
    ...(s.appRead ? [] : ["- App spend not counted: couldn't read the app's database here."]),
  ];
}
