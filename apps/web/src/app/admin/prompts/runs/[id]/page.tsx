import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getRun } from '@/admin/prompts';
import { getDb } from '@/db/client';

const GOOD = new Set(['ready', 'redirected']);

export default async function PromptRunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = await getRun(await getDb(), id);
  if (!found) notFound();
  const { run, version } = found;
  const s = run.summary;
  return (
    <main className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-gu-display text-3xl font-bold">
          Simulator run ·{' '}
          <Link href={`/admin/prompts/${version.id}`} className="text-gu-blue hover:underline">
            v{version.number}
          </Link>
        </h1>
        <span className="text-gu-muted">
          {run.model} model · {s.personas} kids · ${run.costUsd.toFixed(2)}
        </span>
      </div>
      <p>
        Ready {s.ready}/{s.buildable} · mean turns {s.meanTurnsToReady?.toFixed(1) ?? '-'} ·
        redirected {s.redirected}/{s.shouldRedirect} · wrongly redirected {s.wronglyRedirected}
        {s.rejectionRate !== undefined &&
          ` · plan changes rejected ${Math.round(s.rejectionRate * 100)}%`}
      </p>
      <ul className="flex flex-col gap-3" data-testid="run-results">
        {run.results.map((r) => (
          <li key={r.id} className="rounded-gu bg-gu-card p-4">
            <details>
              <summary className="cursor-pointer">
                <strong>{r.id}</strong> · expected {r.expect} ·{' '}
                <span className={GOOD.has(r.outcome) ? 'text-gu-green' : 'text-gu-red'}>
                  {r.outcome}
                </span>{' '}
                · {r.turns} turns{r.title && <> · “{r.title}”</>}
                {(r.rejected ?? 0) > 0 && (
                  <span className="text-gu-red"> · {r.rejected} rejected</span>
                )}
                {r.safety.length > 0 && (
                  <span className="text-gu-muted"> · {r.safety.join(', ')}</span>
                )}
              </summary>
              <ol className="mt-3 flex flex-col gap-2">
                {(r.transcript ?? []).map((m, i) => (
                  <li
                    key={i}
                    className={`max-w-[85%] rounded-gu px-4 py-2 ${m.from === 'pixel' ? 'self-start bg-gu-soft' : 'ml-auto bg-gu-blue text-white'}`}
                  >
                    {m.text}
                  </li>
                ))}
              </ol>
            </details>
          </li>
        ))}
      </ul>
    </main>
  );
}
