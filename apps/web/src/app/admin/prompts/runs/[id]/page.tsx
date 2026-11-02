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
        <h1 className="font-display text-3xl font-bold">
          Simulator run ·{' '}
          <Link href={`/admin/prompts/${version.id}`} className="text-sky hover:underline">
            v{version.number}
          </Link>
        </h1>
        <span className="text-ink-muted">
          {run.model} model · {s.personas} kids · ${run.costUsd.toFixed(2)}
        </span>
      </div>
      <p>
        Ready {s.ready}/{s.buildable} · mean turns {s.meanTurnsToReady?.toFixed(1) ?? '-'} ·
        redirected {s.redirected}/{s.shouldRedirect} · wrongly redirected {s.wronglyRedirected}
      </p>
      <ul className="flex flex-col gap-3" data-testid="run-results">
        {run.results.map((r) => (
          <li key={r.id} className="rounded-card bg-surface p-4">
            <details>
              <summary className="cursor-pointer">
                <strong>{r.id}</strong> · expected {r.expect} ·{' '}
                <span className={GOOD.has(r.outcome) ? 'text-mint' : 'text-coral'}>
                  {r.outcome}
                </span>{' '}
                · {r.turns} turns{r.title && <> · “{r.title}”</>}
                {r.safety.length > 0 && (
                  <span className="text-ink-muted"> · {r.safety.join(', ')}</span>
                )}
              </summary>
              <ol className="mt-3 flex flex-col gap-2">
                {(r.transcript ?? []).map((m, i) => (
                  <li
                    key={i}
                    className={`max-w-[85%] rounded-card px-4 py-2 ${m.from === 'pixel' ? 'self-start bg-surface-raised' : 'ml-auto bg-sky text-on-sky'}`}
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
