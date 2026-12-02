import Link from 'next/link';
import { recentBuilds } from '@/admin/admin';
import { getDb } from '@/db/client';
import { pacificDateTime } from '@/admin/time';

const STATUSES = ['queued', 'running', 'passed', 'failed'] as const;
const time = { format: pacificDateTime };

export default async function AdminBuilds({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const filter = STATUSES.find((s) => s === status);
  const rows = await recentBuilds(await getDb(), { ...(filter && { status: filter }) });
  return (
    <main className="flex flex-col gap-6">
      <h1 className="font-gu-display text-3xl font-bold">Builds</h1>
      <nav className="flex flex-wrap gap-2" aria-label="Filter builds">
        {[undefined, ...STATUSES].map((s) => (
          <Link
            key={s ?? 'all'}
            href={s ? `/admin/builds?status=${s}` : '/admin/builds'}
            className={`flex min-h-target items-center rounded-button px-4 ${
              s === filter ? 'bg-gu-blue text-white' : 'bg-gu-card hover:bg-gu-soft'
            }`}
          >
            {s ?? 'all'}
          </Link>
        ))}
      </nav>
      <table className="w-full text-left">
        <thead className="text-gu-muted">
          <tr>
            <th className="py-2">When</th>
            <th className="py-2">Game</th>
            <th className="py-2">Kind</th>
            <th className="py-2">Status</th>
            <th className="py-2 text-right">Attempts</th>
            <th className="py-2 text-right">Cost</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ build, gameTitle }) => (
            <tr key={build.id} className="border-t border-gu-line">
              <td className="py-2">{time.format(build.createdAt)}</td>
              <td className="py-2">
                <Link href={`/admin/builds/${build.id}`} className="text-gu-blue hover:underline">
                  {gameTitle}
                </Link>
              </td>
              <td className="py-2">{build.kind}</td>
              <td className={`py-2 ${build.status === 'failed' ? 'text-gu-red' : ''}`}>
                {build.status}
              </td>
              <td className="py-2 text-right">{build.attempts}</td>
              <td className="py-2 text-right">${build.costUsd.toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="text-gu-muted">No builds.</p>}
    </main>
  );
}
