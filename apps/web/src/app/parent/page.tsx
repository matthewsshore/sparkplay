import Link from 'next/link';
import type { Metadata } from 'next';
import { getAuth } from '@/auth/server';
import { Icon } from '@/components/icon';
import {
  CountBubble,
  GuAvatar,
  GuButton,
  GuCard,
  GuProgress,
  ParentShell,
  guButtonClass,
  GU_INPUT,
} from '@/components/gu/ui';
import { daysAgo } from '@/admin/admin';
import { getDb } from '@/db/client';
import { familyOverview, pendingLaunches, recentGames, safetySummary } from '@/family/parent-view';
import { LIMITS, pendingAllowanceRequests } from '@/kid/allowances';
import {
  consentAction,
  decideAllowanceAction,
  decideLaunchAction,
  setApprovalAction,
  signInAction,
  signOutAction,
} from '../actions';

export const metadata: Metadata = { title: 'Sparkplay for parents' };
export const dynamic = 'force-dynamic';

const STATUS = {
  draft: 'Planning',
  'sneak-peek': 'Sneak peek',
  launched: 'Launched',
  archived: 'Archived',
};
/** "1 message had personal details removed", "2 ideas steered to a kinder version". */
function safetyLine(kind: string, n: number): string {
  const many = n !== 1;
  switch (kind) {
    case 'personal-info':
      return `${n} ${many ? 'messages' : 'message'} had personal details removed`;
    case 'redirect':
      return `${n} ${many ? 'ideas' : 'idea'} steered to a kinder version`;
    case 'refuse':
      return `${n} ${many ? 'ideas' : 'idea'} Pixel said no to`;
    case 'flag':
      return `${n} ${many ? 'requests' : 'request'} flagged for our team`;
    default:
      return `${n} × ${kind}`;
  }
}
const day = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });

function ErrorBanner({ error }: { error?: string | undefined }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-2xl bg-[#fde8e6] px-4 py-3 font-semibold text-gu-red">
      {error}
    </p>
  );
}

/** Screen 10 (docs/design): the parent dashboard, after sign-in and consent. */
export default async function ParentPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const parent = await (await getAuth()).parent();

  if (!parent)
    return (
      <ParentShell>
        <div className="mx-auto flex w-full max-w-md flex-col gap-5 pt-6">
          <h1 className="font-gu-display text-3xl font-semibold">Sign in</h1>
          <ErrorBanner error={error} />
          <GuCard>
            <p className="mb-4 text-gu-muted">
              Dev sign-in: no password yet. Real sign-in and parental consent come later.
            </p>
            <form action={signInAction} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 font-bold">
                Email
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  className={GU_INPUT}
                />
              </label>
              <label className="flex flex-col gap-1.5 font-bold">
                Your name
                <input name="displayName" autoComplete="given-name" className={GU_INPUT} />
              </label>
              <GuButton label="Sign in" />
            </form>
          </GuCard>
          <Link href="/" className="text-center font-bold text-gu-blue">
            Back to the kids&apos; screen
          </Link>
        </div>
      </ParentShell>
    );

  if (!parent.consentAt)
    return (
      <ParentShell>
        <div className="mx-auto flex w-full max-w-md flex-col gap-5 pt-6">
          <h1 className="font-gu-display text-3xl font-semibold">Welcome, {parent.displayName}</h1>
          <ErrorBanner error={error} />
          <GuCard>
            <form action={consentAction} className="flex flex-col gap-4">
              <label className="flex items-start gap-3">
                <input
                  name="consent"
                  type="checkbox"
                  value="yes"
                  className="mt-1 size-5 accent-gu-blue"
                />
                <span>
                  I&apos;m the parent or guardian, and I agree to my kids using Sparkplay. (Stub:
                  verifiable parental consent comes later.)
                </span>
              </label>
              <GuButton label="Continue" />
            </form>
          </GuCard>
        </div>
      </ParentShell>
    );

  const db = await getDb();
  const week = daysAgo(7);
  const [requests, launches, family, recent, safety] = await Promise.all([
    pendingAllowanceRequests(db, parent.id),
    pendingLaunches(db, parent.id),
    familyOverview(db, parent.id),
    recentGames(db, parent.id, 8),
    safetySummary(db, parent.id, week),
  ]);
  const needs = requests.length + launches.length;

  return (
    <ParentShell active="/parent">
      <h1 className="font-gu-display text-[2rem] font-semibold">Hi, {parent.displayName}</h1>
      <ErrorBanner error={error} />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="flex min-w-0 flex-col gap-6">
          <GuCard
            title={
              <span className="flex items-center gap-2">
                Needs your OK {needs > 0 && <CountBubble count={needs} />}
              </span>
            }
          >
            {needs === 0 ? (
              <p className="text-gu-muted">Nothing waiting. We&apos;ll show requests here.</p>
            ) : (
              <ul className="flex flex-col gap-3" data-testid="needs-ok">
                {requests.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gu-soft p-4"
                  >
                    <div>
                      <p className="font-extrabold">{r.kidName} wants to launch more games</p>
                      <p className="text-sm text-gu-muted">
                        Used all {r.used} this month.
                        {r.gameTitle && ` ${r.gameTitle} is ready to launch.`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <form action={decideAllowanceAction}>
                        <input type="hidden" name="requestId" value={r.id} />
                        <input type="hidden" name="decision" value="grant" />
                        <GuButton label={`Allow ${LIMITS.extraPerGrant} more`} small />
                      </form>
                      <form action={decideAllowanceAction}>
                        <input type="hidden" name="requestId" value={r.id} />
                        <input type="hidden" name="decision" value="decline" />
                        <GuButton label="Not now" variant="plain" small />
                      </form>
                    </div>
                  </li>
                ))}
                {launches.map((w) => (
                  <li
                    key={w.gameId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gu-soft p-4"
                  >
                    <div>
                      <p className="font-extrabold">
                        {w.kidName} wants to launch {w.title}
                      </p>
                      <p className="text-sm text-gu-muted">You asked to approve launches.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <form action={decideLaunchAction}>
                        <input type="hidden" name="gameId" value={w.gameId} />
                        <input type="hidden" name="decision" value="approve" />
                        <GuButton label="Approve" small />
                      </form>
                      <form action={decideLaunchAction}>
                        <input type="hidden" name="gameId" value={w.gameId} />
                        <input type="hidden" name="decision" value="decline" />
                        <GuButton label="Not now" variant="plain" small />
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </GuCard>

          {family.length === 0 ? (
            <GuCard title="Add your kids">
              <p className="mb-4 text-gu-muted">Add a profile for each kid who will make games.</p>
              <GuButton label="Add a kid" href="/parent/kids" />
            </GuCard>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {family.map((k) => (
                <Link
                  key={k.id}
                  href={`/parent/kids/${k.id}`}
                  className="flex flex-col gap-3 rounded-gu bg-gu-card p-5 transition hover:ring-2 hover:ring-gu-blue-soft"
                >
                  <span className="flex items-center gap-3">
                    <GuAvatar name={k.name} />
                    <span>
                      <span className="block text-lg font-extrabold">{k.name}</span>
                      <span className="text-sm font-bold text-gu-muted">Age {k.age}</span>
                    </span>
                  </span>
                  <span className="text-sm font-extrabold">
                    {k.launchesUsed} of {k.launchesLimit} launches used this month
                  </span>
                  <GuProgress
                    value={k.launchesUsed}
                    max={k.launchesLimit}
                    label={`${k.name}'s launches`}
                  />
                  <span className="text-sm text-gu-muted">
                    {k.games} {k.games === 1 ? 'game' : 'games'} · {k.launched} launched
                  </span>
                </Link>
              ))}
            </div>
          )}

          <GuCard
            title="Recent games"
            action={
              <Link href="/parent/games" className="font-bold text-gu-blue">
                See all
              </Link>
            }
          >
            {recent.length === 0 ? (
              <p className="text-gu-muted">No games yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left">
                  <thead className="text-sm text-gu-muted">
                    <tr className="border-b border-gu-line">
                      <th className="px-2 py-2 font-bold">Game</th>
                      <th className="px-2 py-2 font-bold">Made by</th>
                      <th className="px-2 py-2 font-bold">Status</th>
                      <th className="px-2 py-2 font-bold">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((g) => (
                      <tr key={g.id} className="border-b border-gu-line last:border-0">
                        <td className="px-2 py-3 font-extrabold">
                          <Link href={`/parent/kids/${g.kidId}`} className="hover:text-gu-blue">
                            {g.title}
                          </Link>
                        </td>
                        <td className="px-2 py-3">{g.kidName}</td>
                        <td className="px-2 py-3">{STATUS[g.status]}</td>
                        <td className="px-2 py-3">{day.format(g.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GuCard>
        </div>

        <aside className="flex flex-col gap-6">
          <section className="rounded-gu bg-gu-side p-6 text-white">
            <p className="text-sm font-extrabold uppercase tracking-wide text-[#c9cee0]">
              Your plan
            </p>
            <p className="mt-1 font-gu-display text-2xl font-semibold">Family (beta)</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px]">
              <li>{LIMITS.launchesPerMonth} new games per kid each month</li>
              <li>{LIMITS.sneakPeeksPerGame} sneak peeks per game</li>
              <li>{LIMITS.editsPerGame} small edits per game</li>
              <li>Single-player games</li>
            </ul>
            <p className="mt-4 text-sm text-[#c9cee0]">Plans and billing are coming soon.</p>
          </section>

          <GuCard title="Controls">
            <form action={setApprovalAction} className="flex flex-col gap-4">
              <label className="flex items-center justify-between gap-4 font-bold">
                Ask me before my kids launch a game
                <input
                  name="approve"
                  type="checkbox"
                  defaultChecked={parent.approveLaunches}
                  className="size-5 shrink-0 accent-gu-blue"
                />
              </label>
              <button type="submit" className={guButtonClass('plain', true)}>
                Save
              </button>
            </form>
          </GuCard>

          <GuCard>
            <div className="flex gap-3" data-testid="safety-check">
              <Icon name="shield" className="mt-0.5 size-6 shrink-0 text-gu-green" />
              <div>
                <h2 className="font-extrabold">Safety check</h2>
                {safety.length === 0 ? (
                  <p className="text-[15px] text-gu-muted">
                    Nothing flagged this week. Pixel checks every message, and every game is tested
                    before anyone plays it.
                  </p>
                ) : (
                  <ul className="mt-1 text-[15px] text-gu-muted">
                    {safety.map((s) => (
                      <li key={s.kind}>{safetyLine(s.kind, s.count)} this week</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </GuCard>

          <form action={signOutAction}>
            <GuButton label="Sign out" variant="plain" />
          </form>
        </aside>
      </div>
    </ParentShell>
  );
}
