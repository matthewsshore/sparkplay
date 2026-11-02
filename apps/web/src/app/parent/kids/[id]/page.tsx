import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getAuth } from '@/auth/server';
import { Card } from '@/components/form';
import { KidButton } from '@/components/kid-button';
import { getDb } from '@/db/client';
import { kidGamesForParent } from '@/family/parent-view';

export const metadata: Metadata = { title: 'Games · Grown-ups · Sparkplay' };
export const dynamic = 'force-dynamic';

const STATUS = {
  draft: 'Planning',
  'sneak-peek': 'Sneak peek',
  launched: 'Launched',
  archived: 'Archived',
};
const KIND = { 'sneak-peek': 'Sneak peek', launch: 'Launch', edit: 'Change' };
const RESULT = { queued: 'Waiting', running: 'Building', passed: 'Worked', failed: "Didn't work" };

export default async function KidGamesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parent = await (await getAuth()).parent();
  if (!parent) redirect('/parent');
  const list = await kidGamesForParent(await getDb(), parent.id, id);
  if (!list) redirect('/parent');
  const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-8 px-4 py-10 sm:px-8">
      <div>
        <KidButton href="/parent" icon="back" label="Grown-ups" variant="quiet" />
      </div>
      <h1 className="font-display text-3xl font-bold">
        {list[0]?.kidName ? `${list[0].kidName}'s games` : 'Games'}
      </h1>
      {list.length === 0 && <p className="text-ink-muted">No games yet.</p>}
      {list.map(({ game, versions, builds }) => (
        <Card key={game.id} title={game.title}>
          <p className="text-ink-muted">
            {STATUS[game.status]} · {versions} version{versions === 1 ? '' : 's'}
            {game.launchRequestedAt && ' · waiting for your OK to launch'}
          </p>
          {builds.length > 0 && (
            <table className="w-full text-left">
              <caption className="sr-only">Build history</caption>
              <thead className="text-ink-muted">
                <tr>
                  <th className="py-2 font-semibold">When</th>
                  <th className="py-2 font-semibold">What</th>
                  <th className="py-2 font-semibold">Result</th>
                </tr>
              </thead>
              <tbody>
                {builds.map((b) => (
                  <tr key={b.id} className="border-t border-surface-raised">
                    <td className="py-2">{day.format(b.createdAt)}</td>
                    <td className="py-2">
                      {KIND[b.kind]}
                      {b.request && <span className="text-ink-muted"> · {b.request}</span>}
                    </td>
                    <td className="py-2">{RESULT[b.status]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ))}
    </main>
  );
}
