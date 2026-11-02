import Link from 'next/link';
import { costByKind, overview, pixelChatCost, recentBuilds } from '@/admin/admin';
import { getDb } from '@/db/client';

const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
const KIND = { 'sneak-peek': 'Sneak peek', launch: 'Launch', edit: 'Edit' };

export default async function AdminOverview() {
  const db = await getDb();
  const [stats, costs, chats, editChats, failures] = await Promise.all([
    overview(db),
    costByKind(db),
    pixelChatCost(db, 'design'),
    pixelChatCost(db, 'edit'),
    recentBuilds(db, { status: 'failed', limit: 10 }),
  ]);
  const tiles = [
    ['Games', stats.games],
    ['Launched', stats.launched],
    ['Building now', stats.activeBuilds],
    ['Failed builds', stats.failedBuilds],
    ['Safety to review', stats.unreviewedSafety],
  ] as const;
  return (
    <main className="flex flex-col gap-8">
      <h1 className="font-display text-3xl font-bold">Overview</h1>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {tiles.map(([label, value]) => (
          <li key={label} className="rounded-card bg-surface p-4">
            <p className="text-ink-muted">{label}</p>
            <p className="font-display text-3xl font-bold">{value}</p>
          </li>
        ))}
      </ul>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-semibold">AI cost</h2>
        <table className="w-full text-left" data-testid="costs">
          <thead className="text-ink-muted">
            <tr>
              <th className="py-2">Kind</th>
              <th className="py-2 text-right">Builds</th>
              <th className="py-2 text-right">Passed</th>
              <th className="py-2 text-right">Failed</th>
              <th className="py-2 text-right">Total</th>
              <th className="py-2 text-right">Per passed build</th>
            </tr>
          </thead>
          <tbody>
            {costs.map((c) => (
              <tr key={c.kind} className="border-t border-surface-raised">
                <td className="py-2">{KIND[c.kind]}</td>
                <td className="py-2 text-right">{c.builds}</td>
                <td className="py-2 text-right">{c.passed}</td>
                <td className="py-2 text-right">{c.failed}</td>
                <td className="py-2 text-right">{usd(c.totalUsd)}</td>
                <td className="py-2 text-right">{usd(c.perPassedUsd)}</td>
              </tr>
            ))}
            <tr className="border-t border-surface-raised">
              <td className="py-2">Pixel chats (per game designed)</td>
              <td className="py-2 text-right">{chats.conversations}</td>
              <td className="py-2 text-right">-</td>
              <td className="py-2 text-right">-</td>
              <td className="py-2 text-right">{usd(chats.totalUsd)}</td>
              <td className="py-2 text-right">{usd(chats.perConversationUsd)}</td>
            </tr>
            <tr className="border-t border-surface-raised">
              <td className="py-2">Change requests (per launched game)</td>
              <td className="py-2 text-right">{editChats.conversations}</td>
              <td className="py-2 text-right">-</td>
              <td className="py-2 text-right">-</td>
              <td className="py-2 text-right">{usd(editChats.totalUsd)}</td>
              <td className="py-2 text-right">{usd(editChats.perConversationUsd)}</td>
            </tr>
          </tbody>
        </table>
        <p className="text-ink-muted">
          Build cost includes failed attempts. Change requests are the edit classifier&apos;s cost.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-semibold">Recent failures</h2>
        {failures.length === 0 ? (
          <p className="text-ink-muted">No failed builds.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {failures.map(({ build, gameTitle }) => (
              <li key={build.id}>
                <Link href={`/admin/builds/${build.id}`} className="text-sky hover:underline">
                  {gameTitle} · {KIND[build.kind]}
                </Link>{' '}
                <span className="text-ink-muted">· {build.error}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
