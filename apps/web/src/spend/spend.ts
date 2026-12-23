/**
 * The app's model spend: writing each dated cost to the spend log (`model_spend`), and the month's
 * total against the budget (`SPARKPLAY_MONTHLY_BUDGET_USD`, default $150) for `/admin` and the
 * chief of staff's brief. Builds and simulator runs keep their cost on their own rows; the sums
 * live in `@sparkplay/agents` (`spend.ts`) so the brief and the admin page agree. The 3D makers'
 * credits (Ludo, Tripo) are logged beside it (`maker_credits`) and never turned into dollars.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  benchmarkCredits,
  benchmarkSpend,
  monthlyBudget,
  monthlyBudgetUsd,
  monthOf,
  monthSpend,
  readAppCredits,
  readAppSpend,
  type LoggedSource,
  type Maker,
  type MakerCredits,
  type MonthSpend,
  type SpendSource,
} from '@sparkplay/agents';
import type { ModelClient, Usage } from '@sparkplay/model';
import { APP_DIR, type Db } from '@/db/client';
import { makerCredits, modelSpend } from '@/db/schema';

/** A database or a transaction: anything that can insert. */
type Writer = Pick<Db, 'insert'>;

/** Logs one cost (nothing for $0 or a bad number). */
export async function recordSpend(
  db: Writer,
  source: LoggedSource,
  usd: number | undefined,
  gameId?: string,
): Promise<void> {
  if (usd === undefined || !Number.isFinite(usd) || usd <= 0) return;
  await db.insert(modelSpend).values({ source, usd, ...(gameId && { gameId }) });
}

/**
 * Logs a cost without holding up the caller (pictures are drawn in the background); a failure to
 * log is printed, never thrown.
 */
export function recordSpendLater(
  db: () => Promise<Writer>,
  source: LoggedSource,
  usd: number,
): void {
  if (!Number.isFinite(usd) || usd <= 0) return;
  void db()
    .then((d) => recordSpend(d, source, usd))
    .catch((error: unknown) =>
      console.error(`[spend] couldn't log $${usd.toFixed(4)} (${source}): ${String(error)}`),
    );
}

/** Logs a 3D maker's credits (Ludo, Tripo) without holding up the caller, as `recordSpendLater`. */
export function recordCreditsLater(db: () => Promise<Writer>, maker: Maker, credits: number): void {
  if (!Number.isFinite(credits) || credits <= 0) return;
  void db()
    .then((d) => d.insert(makerCredits).values({ maker, credits }))
    .catch((error: unknown) =>
      console.error(`[spend] couldn't log ${credits} ${maker} credits: ${String(error)}`),
    );
}

type CostOf = (usage: Usage, model: string) => number;

/** A model client that logs each call's cost as it comes back. */
export function spendingClient(
  client: ModelClient,
  record: (usd: number) => void,
  costOf: CostOf,
): ModelClient {
  return {
    async generate(request) {
      const response = await client.generate(request);
      record(costOf(response.usage, response.model));
      return response;
    },
  };
}

/** A drawing function (`openaiImage`) that logs each picture's cost (`modelOf`: its model). */
export function spendingDraw<A extends unknown[], R extends { usage: Usage }>(
  draw: (...args: A) => Promise<R>,
  record: (usd: number) => void,
  costOf: CostOf,
  modelOf: (...args: A) => string,
): (...args: A) => Promise<R> {
  return async (...args) => {
    const picture = await draw(...args);
    record(costOf(picture.usage, modelOf(...args)));
    return picture;
  };
}

const REPO_DIR = join(APP_DIR, '..', '..');

/** `benchmark/HISTORY.md`, or nothing when it can't be read (no benchmark runs are counted). */
function benchmarkHistory(repo: string): string {
  try {
    return readFileSync(join(repo, 'benchmark', 'HISTORY.md'), 'utf8');
  } catch {
    return '';
  }
}

/** The app's spend in a month by source, from its database. */
export function appSpend(db: Db, month: string): Promise<Partial<Record<SpendSource, number>>> {
  return readAppSpend(queryOf(db), month);
}

/** The app's 3D maker credits in a month, from its database. */
export function appCredits(db: Db, month: string): Promise<MakerCredits> {
  return readAppCredits(queryOf(db), month);
}

const queryOf = (db: Db) => async (text: string) =>
  (await db.$client.query(text)).rows as Record<string, unknown>[];

/** `SPARKPLAY_MONTHLY_BUDGET_USD`, else the roadmap's gate G1 figure, else $150 (as the brief). */
export function budgetUsd(env: Record<string, string | undefined>, repo: string): number {
  let roadmap: number | undefined;
  try {
    roadmap = monthlyBudget(readFileSync(join(repo, 'docs', 'ROADMAP.md'), 'utf8'));
  } catch {
    roadmap = undefined;
  }
  return monthlyBudgetUsd(env, roadmap);
}

/** This month's model spend (app plus benchmarks) against the budget, and its 3D maker credits. */
export async function spendThisMonth(
  db: Db,
  options: { now?: Date; env?: Record<string, string | undefined>; repo?: string } = {},
): Promise<MonthSpend> {
  const month = monthOf(options.now ?? new Date());
  const repo = options.repo ?? REPO_DIR;
  const history = benchmarkHistory(repo);
  return monthSpend({
    month,
    app: await appSpend(db, month),
    benchmarksUsd: benchmarkSpend(history, month).usd,
    appCredits: await appCredits(db, month),
    benchmarkCredits: benchmarkCredits(history, month),
    budgetUsd: budgetUsd(options.env ?? process.env, repo),
  });
}
