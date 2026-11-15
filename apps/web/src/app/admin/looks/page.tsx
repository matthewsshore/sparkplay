import Link from 'next/link';
import { loadLooksRuns, meanLooks } from '@/admin/looks';
import { requireAdmin } from '@/admin/server';

export const dynamic = 'force-dynamic';

/** The looks benchmark: how good typical kid games look, run by run (`pnpm bench:looks`). */
export default async function AdminLooks({
  searchParams,
}: {
  searchParams: Promise<{ run?: string }>;
}) {
  await requireAdmin();
  const { run: wanted } = await searchParams;
  const runs = loadLooksRuns();
  const run = runs.find((r) => r.folder === wanted) ?? runs[0];
  const before = run ? runs[runs.indexOf(run) + 1] : undefined;
  const avg = run ? meanLooks(run) : null;
  const prev = before ? meanLooks(before) : null;
  return (
    <main className="flex flex-col gap-6">
      <h1 className="font-gu-display text-3xl font-bold">Looks benchmark</h1>
      <p className="text-gu-muted">
        Typical kid ideas built as 3D launches, and how good each game looks to QA&apos;s judge
        (0-10: place, characters, scenery, arrangement, polish). Run <code>pnpm bench:looks</code>{' '}
        after a quality change and compare.
      </p>
      {!run ? (
        <p>No runs yet.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {runs.map((r) => (
              <Link
                key={r.folder}
                href={`/admin/looks?run=${r.folder}`}
                aria-current={r === run ? 'page' : undefined}
                className={`rounded-button border border-gu-line px-3 py-1 text-sm font-semibold ${
                  r === run ? 'bg-gu-blue text-white' : 'bg-gu-card'
                }`}
              >
                {r.folder}
              </Link>
            ))}
          </div>
          <ul className="flex flex-wrap gap-6 text-sm">
            <li>
              Built: <b>{run.entries.filter((e) => e.outcome === 'pass').length}</b> of{' '}
              {run.entries.length}
            </li>
            <li>
              Mean looks: <b>{avg === null ? '-' : avg.toFixed(1)}</b>
              {prev !== null && before && ` (${before.folder}: ${prev.toFixed(1)})`}
            </li>
            <li>
              At or above 7: <b>{run.entries.filter((e) => (e.score ?? 0) >= 7).length}</b>
            </li>
            <li>
              Cost: <b>${run.entries.reduce((n, e) => n + e.costUsd, 0).toFixed(2)}</b>
            </li>
          </ul>
          <ul
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
            data-testid="looks-gallery"
          >
            {[...run.entries]
              .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
              .map((e) => (
                <li
                  key={e.id}
                  className="flex gap-3 rounded-card border border-gu-line bg-gu-card p-3"
                >
                  {e.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a local benchmark file
                    <img
                      src={`/admin/looks/image/${run.folder}/${e.image}`}
                      alt={`${e.title ?? e.id} screenshot`}
                      className="h-48 w-[108px] shrink-0 rounded-lg bg-black object-cover"
                    />
                  ) : (
                    <div className="flex h-48 w-[108px] shrink-0 items-center justify-center rounded-lg bg-[#e3e7f2] text-center text-xs text-gu-muted">
                      {e.outcome === 'pass' ? 'No picture' : 'Not built'}
                    </div>
                  )}
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="font-bold">{e.title ?? e.id}</p>
                    <p className="text-2xl font-bold">
                      {e.score === null ? '-' : e.score}
                      <span className="text-sm font-normal text-gu-muted">/10</span>
                    </p>
                    <p className="text-xs text-gu-muted">
                      Models {e.characters} · scenery {e.scenery}
                      {e.theme ? ` · ${e.theme}` : ''} · {e.attempts} tries · $
                      {e.costUsd.toFixed(2)}
                    </p>
                    <p className="text-xs italic text-gu-muted">&ldquo;{e.idea}&rdquo;</p>
                    {e.notes.length > 0 && (
                      <ul className="list-disc pl-4 text-xs">
                        {e.notes.map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        </>
      )}
    </main>
  );
}
