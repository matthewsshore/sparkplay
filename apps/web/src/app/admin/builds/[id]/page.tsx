import { notFound } from 'next/navigation';
import { getBuild, qaFailures } from '@/admin/admin';
import { getDb } from '@/db/client';
import { pacificDateTime } from '@/admin/time';

export default async function AdminBuild({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await getBuild(await getDb(), id);
  if (!row) notFound();
  const { build, gameTitle } = row;
  const failures = qaFailures(build.qaReport);
  const facts = [
    ['Game', gameTitle],
    ['Kind', build.kind],
    ['Status', build.status],
    ['Attempts', String(build.attempts)],
    ['Cost', `$${build.costUsd.toFixed(3)}`],
    ['Created', pacificDateTime(build.createdAt)],
    ['Finished', build.finishedAt ? pacificDateTime(build.finishedAt) : '-'],
    ['Request', build.request ?? '-'],
    ['Error', build.error ?? '-'],
  ];
  return (
    <main className="flex flex-col gap-6">
      <h1 className="font-gu-display text-3xl font-bold">Build {build.id.slice(0, 8)}</h1>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-gu-muted">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <section className="flex flex-col gap-3">
        <h2 className="font-gu-display text-2xl font-semibold">QA failures</h2>
        {failures.length === 0 ? (
          <p className="text-gu-muted">None reported.</p>
        ) : (
          <ul className="flex flex-col gap-2" data-testid="qa-failures">
            {failures.map((f, i) => (
              <li key={i} className="rounded-button bg-gu-card px-4 py-2">
                <strong>{f.severity}</strong>
                {f.layer && <span className="text-gu-muted"> · {f.layer}</span>} · {f.message}
              </li>
            ))}
          </ul>
        )}
      </section>
      <details>
        <summary className="cursor-pointer text-gu-muted">QA report (JSON)</summary>
        <pre className="mt-3 max-h-[60vh] overflow-auto rounded-gu bg-gu-card p-4 text-sm">
          {JSON.stringify(build.qaReport, null, 2) ?? 'null'}
        </pre>
      </details>
      <details>
        <summary className="cursor-pointer text-gu-muted">Spec (JSON)</summary>
        <pre className="mt-3 max-h-[60vh] overflow-auto rounded-gu bg-gu-card p-4 text-sm">
          {JSON.stringify(build.spec, null, 2)}
        </pre>
      </details>
    </main>
  );
}
