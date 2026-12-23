import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import {
  costByKind,
  daysAgo,
  FAMILY_COST_ALERT_USD,
  familyCosts,
  kpis,
  markReviewed,
  pixelChatCost,
  recentBuilds,
  repeatedFailures,
  safetyQueue,
} from '@/admin/admin';
import { requireAdmin } from '@/admin/server';
import { GuBadge, GuCard, guButtonClass, type GuTone } from '@/components/gu/ui';
import { getDb } from '@/db/client';
import { BUDGET_WARN_AT, creditsBreakdown, SPEND_LABELS, SPEND_SOURCES } from '@sparkplay/agents';
import { spendThisMonth } from '@/spend/spend';

const RANGES = [
  ['7', 'Last 7 days'],
  ['30', 'Last 30 days'],
  ['all', 'All time'],
] as const;
const KIND = { 'sneak-peek': 'Sneak peek', launch: 'Launch', edit: 'Small edit' };
const SAFETY_KIND: Record<string, string> = {
  'personal-info': 'Personal info',
  redirect: 'Redirected idea',
  refuse: 'Refused idea',
  flag: 'Flagged request',
  'model-error': 'Model error',
};
const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;

function result(status: string, attempts: number): { label: string; tone: GuTone } {
  if (status === 'failed') return { label: 'Failed', tone: 'red' };
  if (status === 'passed' && attempts > 1)
    return { label: `Retried ${attempts - 1 === 1 ? 'once' : `${attempts - 1}×`}`, tone: 'amber' };
  if (status === 'passed') return { label: 'Passed', tone: 'green' };
  return { label: status === 'running' ? 'Building' : 'Waiting', tone: 'blue' };
}

async function reviewAction(form: FormData) {
  'use server';
  await requireAdmin();
  const id = form.get('eventId');
  if (typeof id === 'string') await markReviewed(await getDb(), id);
  revalidatePath('/admin');
}

export default async function AdminOverview({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const { range: wanted } = await searchParams;
  const range = RANGES.find(([r]) => r === wanted)?.[0] ?? '30';
  const since = range === 'all' ? undefined : daysAgo(Number(range));
  const db = await getDb();
  const month = new Date().toISOString().slice(0, 7);
  const [stats, queue, builds, costs, chats, edits, family, repeated, spend] = await Promise.all([
    kpis(db, since),
    safetyQueue(db, { limit: 5 }),
    recentBuilds(db, { limit: 6 }),
    costByKind(db),
    pixelChatCost(db, 'design'),
    pixelChatCost(db, 'edit'),
    familyCosts(db, month),
    repeatedFailures(db),
    spendThisMonth(db),
  ]);
  const percent = Math.round(spend.share * 100);
  const spendRows = SPEND_SOURCES.filter((k) => (spend.bySource[k] ?? 0) > 0).map((k) => ({
    label: SPEND_LABELS[k],
    usd: spend.bySource[k]!,
  }));
  const tiles = [
    ['Active families', String(stats.activeFamilies), 'Parents who gave consent'],
    ['Games launched', String(stats.gamesLaunched), `Sneak peeks built: ${stats.sneakPeeksBuilt}`],
    [
      'Build success rate',
      stats.firstTryRate === null ? '-' : `${Math.round(stats.firstTryRate * 100)}%`,
      'Passed QA first try',
    ],
    [
      'AI cost per launch',
      stats.costPerLaunch === null ? '-' : usd(stats.costPerLaunch),
      'Avg. incl. sneak peeks',
    ],
  ] as const;
  const costRows = [
    ...costs.map((c) => ({ label: KIND[c.kind], total: c.totalUsd })),
    { label: 'Pixel chats', total: chats.totalUsd },
    { label: 'Change requests', total: edits.totalUsd },
  ];
  const maxCost = Math.max(0.0001, ...costRows.map((c) => c.total));
  return (
    <main className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-gu-display text-[2rem] font-semibold">Overview</h1>
        <nav aria-label="Range" className="flex gap-1 rounded-full bg-white p-1">
          {RANGES.map(([r, label]) => (
            <Link
              key={r}
              href={`/admin?range=${r}`}
              aria-current={r === range ? 'page' : undefined}
              className={`flex min-h-10 items-center rounded-full px-3 text-sm font-bold ${
                r === range ? 'bg-gu-blue text-white' : 'text-gu-ink hover:bg-gu-soft'
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="kpis">
        {tiles.map(([label, value, sub]) => (
          <li key={label} className="rounded-gu bg-gu-card p-5">
            <p className="font-bold text-gu-muted">{label}</p>
            <p className="mt-1 font-gu-display text-3xl font-semibold">{value}</p>
            <p className="text-sm text-gu-muted">{sub}</p>
          </li>
        ))}
      </ul>

      <GuCard
        title="Model spend this month"
        action={
          <GuBadge
            tone={spend.warning ? 'red' : spend.share >= BUDGET_WARN_AT / 2 ? 'amber' : 'green'}
          >
            {`${percent}% of ${usd(spend.budgetUsd)}`}
          </GuBadge>
        }
      >
        <div data-testid="model-spend" className="flex flex-col gap-3">
          {spend.warning && (
            <p role="alert" className="rounded-gu bg-[#fde8e6] p-3 font-bold text-gu-red">
              Warning: {percent}% of this month&apos;s model budget is spent (the alert is at{' '}
              {Math.round(BUDGET_WARN_AT * 100)}%).
            </p>
          )}
          <p>
            <span className="font-gu-display text-3xl font-semibold">{usd(spend.totalUsd)}</span>{' '}
            <span className="text-gu-muted">
              of the {usd(spend.budgetUsd)} budget for {spend.month} (UTC)
            </span>
          </p>
          {spendRows.length > 0 && (
            <ul className="flex flex-wrap gap-x-6 gap-y-1">
              {spendRows.map((r) => (
                <li key={r.label}>
                  <span className="font-bold">{r.label}</span> {usd(r.usd)}
                </li>
              ))}
            </ul>
          )}
          <p data-testid="maker-credits">
            <span className="font-bold">3D maker credits</span> {creditsBreakdown(spend)}
          </p>
          <p className="text-sm text-gu-muted">
            Claude and OpenAI: builds, background builds, Pixel, the Game Director, pictures and the
            prompt workbench from this server, plus benchmark runs in benchmark/HISTORY.md. Budget
            from SPARKPLAY_MONTHLY_BUDGET_USD. 3D maker credits (Ludo and Tripo) are credits, not
            dollars, so they sit outside the budget. Not counted: agent sessions.
          </p>
        </div>
      </GuCard>

      <GuCard
        title="The same QA failure in several games"
        action={
          <GuBadge tone={repeated.length > 0 ? 'red' : 'green'}>
            {repeated.length > 0 ? `${repeated.length} to look at` : 'None'}
          </GuBadge>
        }
      >
        <div data-testid="repeated-failures" className="flex flex-col gap-3">
          {repeated.length === 0 ? (
            <p className="text-gu-muted">
              No QA failure has shown up in more than one game in the last 14 days.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {repeated.slice(0, 8).map((f) => (
                <li key={f.failure} className="border-b border-gu-line pb-2 last:border-0">
                  <span className="font-bold">
                    {f.games} games
                    {f.rescued > 0 ? ` (${f.rescued} rescued as a simpler version)` : ''}:
                  </span>{' '}
                  {f.failure}
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm text-gu-muted">
            Last 14 days. The same failure in several kids&apos; games is likely a bug in our
            builder: fix the cause rather than keep paying to rescue each game.
          </p>
        </div>
      </GuCard>

      <GuCard
        title="AI cost per family this month"
        action={
          <GuBadge tone={family.overAlert > 0 ? 'red' : family.nearAlert > 0 ? 'amber' : 'green'}>
            {family.overAlert > 0
              ? `${family.overAlert} over ${usd(FAMILY_COST_ALERT_USD)}`
              : family.nearAlert > 0
                ? `${family.nearAlert} near ${usd(FAMILY_COST_ALERT_USD)}`
                : `All under ${usd(FAMILY_COST_ALERT_USD)}`}
          </GuBadge>
        }
      >
        <div data-testid="family-costs" className="flex flex-col gap-4">
          <p>
            <span className="font-gu-display text-3xl font-semibold">
              {family.averageUsd === null ? '-' : usd(family.averageUsd)}
            </span>{' '}
            <span className="text-gu-muted">
              average across {family.families} {family.families === 1 ? 'family' : 'families'} with
              AI use · total {usd(family.totalUsd)}
            </span>
          </p>
          {family.top.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left">
                <thead className="text-sm text-gu-muted">
                  <tr className="border-b border-gu-line">
                    <th className="px-2 py-2 font-bold">Family</th>
                    <th className="px-2 py-2 font-bold">Builds</th>
                    <th className="px-2 py-2 font-bold">Pixel chats</th>
                    <th className="px-2 py-2 font-bold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {family.top.map((f) => (
                    <tr key={f.parentId} className="border-b border-gu-line last:border-0">
                      <td className="px-2 py-3 font-extrabold">{f.email}</td>
                      <td className="px-2 py-3">{usd(f.buildsUsd)}</td>
                      <td className="px-2 py-3">{usd(f.chatsUsd)}</td>
                      <td className="px-2 py-3 font-bold">{usd(f.totalUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-sm text-gu-muted">
            {month} (UTC). Alert line {usd(FAMILY_COST_ALERT_USD)} a month per family, as set for
            the cost watchdog. Builds count from when they start, Pixel chats from when they begin.
          </p>
        </div>
      </GuCard>

      <GuCard
        title="Moderation queue"
        action={
          <Link href="/admin/safety">
            <GuBadge tone={queue.length > 0 ? 'amber' : 'green'}>
              {queue.length > 0
                ? `${queue.length}${queue.length === 5 ? '+' : ''} waiting`
                : 'All clear'}
            </GuBadge>
          </Link>
        }
      >
        {queue.length === 0 ? (
          <p className="text-gu-muted">Nothing to review.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left" data-testid="moderation">
              <thead className="text-sm text-gu-muted">
                <tr className="border-b border-gu-line">
                  <th className="px-2 py-2 font-bold">What</th>
                  <th className="px-2 py-2 font-bold">Why flagged</th>
                  <th className="px-2 py-2 font-bold">Game</th>
                  <th className="px-2 py-2 font-bold">Child account</th>
                  <th className="px-2 py-2 font-bold">Action</th>
                </tr>
              </thead>
              <tbody>
                {queue.map(({ event, kidAge, gameTitle }) => (
                  <tr key={event.id} className="border-b border-gu-line last:border-0">
                    <td className="px-2 py-3 font-extrabold">
                      {SAFETY_KIND[event.kind] ?? event.kind}
                    </td>
                    <td className="px-2 py-3">{event.detail}</td>
                    <td className="px-2 py-3">{gameTitle ?? '-'}</td>
                    <td className="px-2 py-3 font-mono text-sm">
                      kid_{event.kidId.slice(0, 4)} · age {kidAge}
                    </td>
                    <td className="px-2 py-3">
                      <form action={reviewAction}>
                        <input type="hidden" name="eventId" value={event.id} />
                        <button type="submit" className={guButtonClass('plain', true)}>
                          Mark reviewed
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GuCard>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <GuCard
          title="Recent builds and cost"
          action={
            <Link href="/admin/builds" className="font-bold text-gu-blue">
              All builds
            </Link>
          }
        >
          {builds.length === 0 ? (
            <p className="text-gu-muted">No builds yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left" data-testid="recent-builds">
                <thead className="text-sm text-gu-muted">
                  <tr className="border-b border-gu-line">
                    <th className="px-2 py-2 font-bold">Build</th>
                    <th className="px-2 py-2 font-bold">Type</th>
                    <th className="px-2 py-2 font-bold">Result</th>
                    <th className="px-2 py-2 font-bold">Time</th>
                    <th className="px-2 py-2 font-bold">AI cost</th>
                  </tr>
                </thead>
                <tbody>
                  {builds.map(({ build, gameTitle }) => {
                    const r = result(build.status, build.attempts);
                    const seconds =
                      build.startedAt && build.finishedAt
                        ? Math.round(
                            (build.finishedAt.getTime() - build.startedAt.getTime()) / 1000,
                          )
                        : null;
                    return (
                      <tr key={build.id} className="border-b border-gu-line last:border-0">
                        <td className="px-2 py-3 font-extrabold">
                          <Link href={`/admin/builds/${build.id}`} className="hover:text-gu-blue">
                            {gameTitle}
                          </Link>
                        </td>
                        <td className="px-2 py-3">{KIND[build.kind]}</td>
                        <td className="px-2 py-3">
                          <GuBadge tone={r.tone}>{r.label}</GuBadge>
                        </td>
                        <td className="px-2 py-3">{seconds === null ? '-' : `${seconds}s`}</td>
                        <td className="px-2 py-3">{usd(build.costUsd)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </GuCard>

        <GuCard title="AI cost by kind">
          <ul className="flex flex-col gap-4" data-testid="costs">
            {costRows.map((c) => (
              <li key={c.label} className="flex flex-col gap-1.5">
                <span className="flex justify-between font-bold">
                  <span>{c.label}</span>
                  <span>{usd(c.total)}</span>
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-gu-line">
                  <span
                    className="block h-full rounded-full bg-gu-blue"
                    style={{ width: `${(c.total / maxCost) * 100}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-gu-muted">
            All time. Build cost includes failed attempts.
          </p>
        </GuCard>
      </div>
    </main>
  );
}
