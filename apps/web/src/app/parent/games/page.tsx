import Link from 'next/link';
import type { Metadata } from 'next';
import { GuBadge, GuCard, ParentShell, type GuTone } from '@/components/gu/ui';
import { requireParent } from '@/components/gu/parent-guard';
import { getDb } from '@/db/client';
import { recentGames } from '@/family/parent-view';

export const metadata: Metadata = { title: 'Games · Sparkplay for parents' };
export const dynamic = 'force-dynamic';

const STATUS: Record<string, { label: string; tone: GuTone }> = {
  draft: { label: 'Planning', tone: 'gray' },
  'sneak-peek': { label: 'Sneak peek', tone: 'amber' },
  launched: { label: 'Launched', tone: 'green' },
  archived: { label: 'Archived', tone: 'gray' },
};
const day = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' });

export default async function ParentGamesPage() {
  const parent = await requireParent();
  const games = await recentGames(await getDb(), parent.id, 200);
  return (
    <ParentShell active="/parent/games">
      <h1 className="font-gu-display text-[2rem] font-semibold">Games</h1>
      <GuCard>
        {games.length === 0 ? (
          <p className="text-gu-muted">No games yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead className="text-sm text-gu-muted">
                <tr className="border-b border-gu-line">
                  <th className="px-2 py-2 font-bold">Game</th>
                  <th className="px-2 py-2 font-bold">Made by</th>
                  <th className="px-2 py-2 font-bold">Status</th>
                  <th className="px-2 py-2 font-bold">Created</th>
                  <th className="px-2 py-2 font-bold">Last change</th>
                </tr>
              </thead>
              <tbody>
                {games.map((g) => (
                  <tr key={g.id} className="border-b border-gu-line last:border-0">
                    <td className="px-2 py-3 font-extrabold">
                      <Link href={`/parent/kids/${g.kidId}`} className="hover:text-gu-blue">
                        {g.title}
                      </Link>
                    </td>
                    <td className="px-2 py-3">{g.kidName}</td>
                    <td className="px-2 py-3">
                      <GuBadge tone={STATUS[g.status]!.tone}>{STATUS[g.status]!.label}</GuBadge>
                    </td>
                    <td className="px-2 py-3">{day.format(g.createdAt)}</td>
                    <td className="px-2 py-3">{day.format(g.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GuCard>
    </ParentShell>
  );
}
