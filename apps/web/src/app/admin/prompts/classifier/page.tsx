import Link from 'next/link';
import {
  CLASSIFIER,
  exampleSpecs,
  getActiveClassifierRole,
  listPromptVersions,
} from '@/admin/prompts';
import { ClassifierTest } from '@/components/classifier-test';
import { ErrorNote } from '@/components/form';
import { getDb } from '@/db/client';
import { classifierVersionsWithEval } from '@/admin/classifier-eval';
import {
  activateClassifierAction,
  runClassifierEvalAction,
  runningRuns,
  saveClassifierAction,
} from '../actions';
import { pacificDateTime } from '@/admin/time';

const time = { format: pacificDateTime };
const BUTTON = 'min-h-target rounded-button px-3 hover:bg-gu-soft';

/** The edit classifier's instructions: versions, make live, try a request. */
export default async function ClassifierWorkbench({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; error?: string }>;
}) {
  const { from, error } = await searchParams;
  const db = await getDb();
  const [versions, live, evals, running] = await Promise.all([
    listPromptVersions(db, CLASSIFIER),
    getActiveClassifierRole(db),
    classifierVersionsWithEval(db),
    runningRuns(),
  ]);
  // The built-in instructions live in the coder agent, which runs from its build.
  const builtIn = await import(/* turbopackIgnore: true */ '@sparkplay/coder-agent').then(
    (m) => m.CLASSIFIER_ROLE,
    () => undefined,
  );
  if (builtIn === undefined)
    return (
      <p className="text-gu-red">
        The coder agent isn&apos;t built yet. Run <code>pnpm build</code>, then reload.
      </p>
    );
  const base = versions.find((v) => v.id === from);
  const startRole = (base?.prompt as { role?: string } | undefined)?.role ?? builtIn;
  const keySet = Boolean(process.env.SPARKPLAY_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY);
  return (
    <main className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-gu-display text-3xl font-bold">Edit classifier</h1>
        <Link href="/admin/prompts" className="text-gu-blue hover:underline">
          Pixel prompts
        </Link>
      </div>
      <p className="text-gu-muted" data-testid="active-classifier">
        Live:{' '}
        <strong className="text-gu-ink">
          {live.version ? `version ${live.version}` : 'the built-in instructions'}
        </strong>
        . The classifier turns a kid&apos;s change request into a spec change; code then decides
        small change / new stuff / new game.
      </p>
      <ErrorNote error={error} />
      <ClassifierTest
        versions={versions.map((v) => ({
          id: v.id,
          label: `v${v.number}${v.note ? ` · ${v.note}` : ''}`,
        }))}
        examples={exampleSpecs().map((e) => e.id)}
        keySet={keySet}
      />
      <table className="w-full text-left">
        <thead className="text-gu-muted">
          <tr>
            <th className="px-2 py-2">Version</th>
            <th className="px-2 py-2">Note</th>
            <th className="px-2 py-2">Saved</th>
            <th className="px-2 py-2" title="Labelled change requests classified correctly">
              Accuracy
            </th>
            <th className="px-2 py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-gu-line">
            <td className="px-2 py-2">
              Built-in {!live.version && <span className="text-gu-orange">● live</span>}
            </td>
            <td className="px-2 py-2 text-gu-muted">The instructions in code</td>
            <td />
            <td />
            <td className="px-2 py-2">
              {live.version && (
                <form action={activateClassifierAction}>
                  <input type="hidden" name="versionId" value="default" />
                  <button className={BUTTON}>Make live</button>
                </form>
              )}
            </td>
          </tr>
          {versions.map((v) => (
            <tr key={v.id} className="border-t border-gu-line">
              <td className="px-2 py-2">
                v{v.number} {v.active && <span className="text-gu-orange">● live</span>}
              </td>
              <td className="px-2 py-2">{v.note || '-'}</td>
              <td className="px-2 py-2 text-sm text-gu-muted">
                {v.createdBy} · {time.format(v.createdAt)}
              </td>
              <td className="px-2 py-2 text-sm" data-testid="accuracy">
                <Accuracy
                  running={running.includes(v.id)}
                  run={evals.find((e) => e.version.id === v.id)?.run}
                />
              </td>
              <td className="px-2 py-2">
                <span className="flex flex-wrap gap-1">
                  <Link
                    href={`/admin/prompts/classifier?from=${v.id}`}
                    className={`${BUTTON} flex items-center`}
                  >
                    Edit as new
                  </Link>
                  <form action={runClassifierEvalAction} className="flex items-center gap-1">
                    <input type="hidden" name="versionId" value={v.id} />
                    <select
                      name="model"
                      defaultValue="dev"
                      aria-label="Model"
                      className="min-h-target rounded-button bg-gu-card px-2"
                    >
                      <option value="dev">dev</option>
                      {keySet && <option value="real">Claude</option>}
                    </select>
                    <button className={BUTTON}>Evaluate</button>
                  </form>
                  {!v.active && (
                    <form action={activateClassifierAction}>
                      <input type="hidden" name="versionId" value={v.id} />
                      <button className={BUTTON}>Make live</button>
                    </form>
                  )}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={saveClassifierAction} className="flex flex-col gap-4">
        <h2 className="font-gu-display text-2xl font-semibold">
          New version {base ? `(from v${base.number})` : '(from the built-in instructions)'}
        </h2>
        <label className="flex flex-col gap-2">
          <span className="font-semibold">What changed (note)</span>
          <input
            name="note"
            maxLength={200}
            className="min-h-target rounded-button border-2 border-gu-line bg-white px-3"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-semibold">Instructions</span>
          <textarea
            name="role"
            rows={18}
            defaultValue={startRole}
            className="rounded-gu border-2 border-gu-line bg-white p-3 font-mono text-sm"
          />
        </label>
        <div>
          <button className="min-h-target-sm rounded-full bg-gu-blue px-6 font-extrabold text-white hover:bg-gu-blue-dark">
            Save as new version
          </button>
        </div>
      </form>
    </main>
  );
}

function Accuracy({
  running,
  run,
}: {
  running: boolean;
  run: Awaited<ReturnType<typeof classifierVersionsWithEval>>[number]['run'];
}) {
  if (running) return <span className="text-gu-orange">running…</span>;
  if (!run) return <span className="text-gu-muted">-</span>;
  const wrong = run.results.filter((r) => r.got !== r.expect);
  return (
    <details>
      <summary className="cursor-pointer">
        {run.summary.correct}/{run.summary.total} · {run.model} · ${run.costUsd.toFixed(2)}
      </summary>
      <p className="mt-1 text-gu-muted">
        {Object.entries(run.summary.byCategory)
          .map(([cat, c]) => `${cat} ${c.correct}/${c.total}`)
          .join(' · ')}
      </p>
      {wrong.length > 0 && (
        <ul className="mt-1 list-inside list-disc">
          {wrong.map((r) => (
            <li key={r.id}>
              “{r.request}”: expected {r.expect}, got {r.got}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
