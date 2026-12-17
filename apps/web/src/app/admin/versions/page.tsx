import Link from 'next/link';
import { daysAgo, ROLLBACK_THRESHOLD, recentRollbacks, versionHealth } from '@/activity/rollback';
import { EARLY_QUIT_SECONDS } from '@/activity/play-signals';
import { getDb } from '@/db/client';
import { pacificDateTime } from '@/admin/time';

const time = { format: pacificDateTime };
const DAYS = [1, 7, 30] as const;
const secs = (ms: number | undefined) => (ms === undefined ? '-' : `${(ms / 1000).toFixed(1)} s`);

/**
 * Game versions with bad play signals (`activity/play-signals.ts`), worst first, and the
 * automatic rollbacks (`activity/rollback.ts`).
 */
export default async function AdminVersions({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const asked = (await searchParams).days;
  const days = DAYS.find((d) => String(d) === asked) ?? 7;
  const db = await getDb();
  const [health, rollbacks] = await Promise.all([
    versionHealth(db, daysAgo(days)),
    recentRollbacks(db),
  ]);
  const bad = health.filter((v) => v.badShare > 0);
  return (
    <main className="flex flex-col gap-6">
      <h1 className="font-gu-display text-3xl font-bold">Game versions</h1>
      <p className="text-gu-muted">
        Launched game versions as kids played them, worst first. A version that fails to load{' '}
        {ROLLBACK_THRESHOLD.minFailed} or more times, and at least{' '}
        {Math.round(ROLLBACK_THRESHOLD.failRate * 100)}% of the times it was opened since it became
        the current version, rolls back on its own to the newest earlier version that loads.
      </p>
      <nav className="flex gap-2" aria-label="Time range">
        {DAYS.map((d) => (
          <Link
            key={d}
            href={`/admin/versions?days=${d}`}
            className={`flex min-h-target items-center rounded-button px-4 ${d === days ? 'bg-gu-blue text-white' : 'bg-gu-card hover:bg-gu-soft'}`}
          >
            {d === 1 ? 'Last day' : `Last ${d} days`}
          </Link>
        ))}
      </nav>

      <section className="flex flex-col gap-3">
        <h2 className="font-gu-display text-xl font-bold">Rollbacks</h2>
        {rollbacks.length === 0 && <p className="text-gu-muted">No rollbacks yet.</p>}
        <ul className="flex flex-col gap-2" data-testid="rollbacks">
          {rollbacks.map((r) => (
            <li key={`${r.gameId}-${r.log.restoredAs}`} className="rounded-gu bg-gu-card px-5 py-3">
              <strong>{r.gameTitle}</strong>: version {r.log.from} failed to load {r.log.loadFailed}{' '}
              of {r.log.opened} times (
              {Object.entries(r.log.errors)
                .map(([type, n]) => `${type} x${n}`)
                .join(', ') || 'no error type'}
              ); went back to version {r.log.to} (now version {r.log.restoredAs}) ·{' '}
              <span className="text-gu-muted">{time.format(r.at)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-gu-display text-xl font-bold">Versions with bad signals</h2>
        {bad.length === 0 ? (
          <p className="text-gu-muted">No bad signals in this time.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left" data-testid="bad-versions">
              <thead className="text-gu-muted">
                <tr>
                  <th className="py-2">Game</th>
                  <th className="py-2">Version</th>
                  <th className="py-2 text-right">Opened</th>
                  <th className="py-2">Failed to load</th>
                  <th className="py-2 text-right">Left loading</th>
                  <th className="py-2 text-right">First frame</th>
                  <th className="py-2 text-right">FPS</th>
                  <th className="py-2 text-right">Quit within {EARLY_QUIT_SECONDS} s</th>
                  <th className="py-2 text-right">Stalled (stuck)</th>
                </tr>
              </thead>
              <tbody>
                {bad.slice(0, 100).map((v) => (
                  <tr key={`${v.gameId}/${v.version}`} className="border-t border-gu-line">
                    <td className="py-2">{v.gameTitle}</td>
                    <td className="py-2">
                      {v.numbers.length ? v.numbers.join(', ') : v.version.slice(0, 8)}
                      {v.current && <span className="text-gu-muted"> (playing now)</span>}
                    </td>
                    <td className="py-2 text-right">{v.opened}</td>
                    <td className={`py-2 ${v.failing ? 'font-bold text-gu-red' : ''}`}>
                      {v.loadFailed}
                      {v.loadFailed > 0 &&
                        ` (${Object.entries(v.errors)
                          .map(([type, n]) => `${type} x${n}`)
                          .join(', ')})`}
                    </td>
                    <td className="py-2 text-right">{v.leftLoading}</td>
                    <td className="py-2 text-right">{secs(v.firstFrameMs)}</td>
                    <td className="py-2 text-right">
                      {v.fps === undefined ? '-' : Math.round(v.fps)}
                    </td>
                    <td className="py-2 text-right">{v.earlyQuits}</td>
                    <td className="py-2 text-right">
                      {v.stalled}
                      {v.stalled > 0 && ` (${v.stuck})`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
