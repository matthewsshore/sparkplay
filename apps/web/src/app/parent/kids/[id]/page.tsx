import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { GuBadge, GuCard, ParentShell, type GuTone } from '@/components/gu/ui';
import { requireParent } from '@/components/gu/parent-guard';
import { getDb } from '@/db/client';
import { kidGamesForParent } from '@/family/parent-view';

export const metadata: Metadata = { title: 'Games · Sparkplay for parents' };
export const dynamic = 'force-dynamic';

const STATUS: Record<string, { label: string; tone: GuTone }> = {
  draft: { label: 'Planning', tone: 'gray' },
  'sneak-peek': { label: 'Sneak peek', tone: 'amber' },
  launched: { label: 'Launched', tone: 'green' },
  archived: { label: 'Archived', tone: 'gray' },
};
const KIND = { 'sneak-peek': 'Sneak peek', launch: 'Launch', edit: 'Change' };
const RESULT: Record<string, { label: string; tone: GuTone }> = {
  queued: { label: 'Waiting', tone: 'gray' },
  running: { label: 'Building', tone: 'blue' },
  passed: { label: 'Worked', tone: 'green' },
  failed: { label: "Didn't work", tone: 'red' },
};
const time = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

export default async function KidGamesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parent = await requireParent();
  const list = await kidGamesForParent(await getDb(), parent.id, id);
  if (!list) redirect('/parent/kids');
  return (
    <ParentShell active="/parent/games">
      <h1 className="font-gu-display text-[2rem] font-semibold">
        {list[0]?.kidName ? `${list[0].kidName}'s games` : 'Games'}
      </h1>
      {list.length === 0 && (
        <GuCard>
          <p className="text-gu-muted">No games yet.</p>
        </GuCard>
      )}
      {list.map(({ game, versions, builds }) => (
        <GuCard
          key={game.id}
          title={game.title}
          action={<GuBadge tone={STATUS[game.status]!.tone}>{STATUS[game.status]!.label}</GuBadge>}
        >
          <p className="mb-3 text-gu-muted">
            {versions} version{versions === 1 ? '' : 's'}
            {game.launchRequestedAt && ' · waiting for your OK to launch'}
          </p>
          {builds.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left">
                <caption className="sr-only">Build history</caption>
                <thead className="text-sm text-gu-muted">
                  <tr className="border-b border-gu-line">
                    <th className="px-2 py-2 font-bold">When</th>
                    <th className="px-2 py-2 font-bold">What</th>
                    <th className="px-2 py-2 font-bold">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {builds.map((b) => (
                    <tr key={b.id} className="border-b border-gu-line last:border-0">
                      <td className="px-2 py-3">{time.format(b.createdAt)}</td>
                      <td className="px-2 py-3">
                        {KIND[b.kind]}
                        {b.request && <span className="text-gu-muted"> · {b.request}</span>}
                      </td>
                      <td className="px-2 py-3">
                        <GuBadge tone={RESULT[b.status]!.tone}>{RESULT[b.status]!.label}</GuBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GuCard>
      ))}
    </ParentShell>
  );
}
