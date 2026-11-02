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
import { activateClassifierAction, saveClassifierAction } from '../actions';

const time = new Intl.DateTimeFormat('en', { dateStyle: 'short', timeStyle: 'short' });
const BUTTON = 'min-h-target rounded-button px-3 hover:bg-surface-raised';

/** The edit classifier's instructions: versions, make live, try a request. */
export default async function ClassifierWorkbench({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; error?: string }>;
}) {
  const { from, error } = await searchParams;
  const db = await getDb();
  const [versions, live] = await Promise.all([
    listPromptVersions(db, CLASSIFIER),
    getActiveClassifierRole(db),
  ]);
  // The built-in instructions live in the coder agent, which runs from its build.
  const builtIn = await import(/* turbopackIgnore: true */ '@sparkplay/coder-agent').then(
    (m) => m.CLASSIFIER_ROLE,
    () => undefined,
  );
  if (builtIn === undefined)
    return (
      <p className="text-coral">
        The coder agent isn&apos;t built yet. Run <code>pnpm build</code>, then reload.
      </p>
    );
  const base = versions.find((v) => v.id === from);
  const startRole = (base?.prompt as { role?: string } | undefined)?.role ?? builtIn;
  const keySet = Boolean(process.env.SPARKPLAY_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY);
  return (
    <main className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-display text-3xl font-bold">Edit classifier</h1>
        <Link href="/admin/prompts" className="text-sky hover:underline">
          Pixel prompts
        </Link>
      </div>
      <p className="text-ink-muted" data-testid="active-classifier">
        Live:{' '}
        <strong className="text-ink">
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
        <thead className="text-ink-muted">
          <tr>
            <th className="px-2 py-2">Version</th>
            <th className="px-2 py-2">Note</th>
            <th className="px-2 py-2">Saved</th>
            <th className="px-2 py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-surface-raised">
            <td className="px-2 py-2">
              Built-in {!live.version && <span className="text-spark">● live</span>}
            </td>
            <td className="px-2 py-2 text-ink-muted">The instructions in code</td>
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
            <tr key={v.id} className="border-t border-surface-raised">
              <td className="px-2 py-2">
                v{v.number} {v.active && <span className="text-spark">● live</span>}
              </td>
              <td className="px-2 py-2">{v.note || '-'}</td>
              <td className="px-2 py-2 text-sm text-ink-muted">
                {v.createdBy} · {time.format(v.createdAt)}
              </td>
              <td className="px-2 py-2">
                <span className="flex flex-wrap gap-1">
                  <Link
                    href={`/admin/prompts/classifier?from=${v.id}`}
                    className={`${BUTTON} flex items-center`}
                  >
                    Edit as new
                  </Link>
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
        <h2 className="font-display text-2xl font-semibold">
          New version {base ? `(from v${base.number})` : '(from the built-in instructions)'}
        </h2>
        <label className="flex flex-col gap-2">
          <span className="font-semibold">What changed (note)</span>
          <input
            name="note"
            maxLength={200}
            className="min-h-target rounded-button border-2 border-surface-raised bg-night px-3"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-semibold">Instructions</span>
          <textarea
            name="role"
            rows={18}
            defaultValue={startRole}
            className="rounded-card border-2 border-surface-raised bg-night p-3 font-mono text-sm"
          />
        </label>
        <div>
          <button className="min-h-target rounded-button bg-spark px-6 font-semibold text-on-spark">
            Save as new version
          </button>
        </div>
      </form>
    </main>
  );
}
