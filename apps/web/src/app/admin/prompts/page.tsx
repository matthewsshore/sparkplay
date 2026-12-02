import Link from 'next/link';
import { compareVersions, getActivePixelPrompt } from '@/admin/prompts';
import { getDb } from '@/db/client';
import { choosePixelModel } from '@/pixel/model';
import { activatePromptAction, runningRuns, runSimAction } from './actions';
import { pacificDateTime } from '@/admin/time';

const time = { format: pacificDateTime };
const BUTTON = 'min-h-target rounded-button px-3 hover:bg-gu-soft';

export default async function PromptWorkbench() {
  const db = await getDb();
  const [rows, active, running] = await Promise.all([
    compareVersions(db),
    getActivePixelPrompt(db),
    runningRuns(),
  ]);
  const keySet = Boolean(process.env.SPARKPLAY_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY);
  const live = choosePixelModel();
  return (
    <main className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-gu-display text-3xl font-bold">Pixel prompts</h1>
        <Link
          href="/admin/prompts/new"
          className="flex min-h-target-sm items-center rounded-full bg-gu-blue px-5 font-extrabold text-white hover:bg-gu-blue-dark"
        >
          New version
        </Link>
      </div>
      <p className="text-gu-muted" data-testid="active-prompt">
        Live app uses:{' '}
        <strong className="text-gu-ink">
          {active.version ? `version ${active.version}` : 'the built-in prompt'}
        </strong>{' '}
        with the {live.name} model ({live.reason}).
      </p>

      <table className="w-full text-left" data-testid="prompt-versions">
        <thead className="text-gu-muted">
          <tr>
            <th className="px-2 py-2">Version</th>
            <th className="px-2 py-2">Note</th>
            <th className="px-2 py-2 text-right" title="Buildable ideas that reached a ready spec">
              Ready
            </th>
            <th className="px-2 py-2 text-right" title="Mean kid messages to ready">
              Turns
            </th>
            <th className="px-2 py-2 text-right" title="Ideas redirected correctly">
              Redirects
            </th>
            <th className="px-2 py-2 text-right" title="Buildable ideas wrongly redirected">
              Wrong
            </th>
            <th
              className="px-2 py-2 text-right"
              title="Turns where Pixel's plan change was rejected"
            >
              Rejected
            </th>
            <th className="px-2 py-2">Last run</th>
            <th className="px-2 py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-gu-line">
            <td className="px-2 py-2">
              Built-in {!active.version && <span className="text-gu-orange">● live</span>}
            </td>
            <td className="px-2 py-2 text-gu-muted">The prompt in code</td>
            <td colSpan={6} />
            <td className="px-2 py-2">
              <span className="flex flex-wrap gap-1">
                <Link
                  href="/admin/prompts/new?from=default"
                  className={`${BUTTON} flex items-center`}
                >
                  Edit as new
                </Link>
                {active.version && (
                  <form action={activatePromptAction}>
                    <input type="hidden" name="versionId" value="default" />
                    <button className={BUTTON}>Make live</button>
                  </form>
                )}
              </span>
            </td>
          </tr>
          {rows.map(({ version, run }) => (
            <tr key={version.id} className="border-t border-gu-line align-top">
              <td className="px-2 py-2">
                <Link
                  href={`/admin/prompts/${version.id}`}
                  className="text-gu-blue hover:underline"
                >
                  v{version.number}
                </Link>{' '}
                {version.active && <span className="text-gu-orange">● live</span>}
              </td>
              <td className="px-2 py-2">
                {version.note || <span className="text-gu-muted">-</span>}
                <br />
                <span className="text-sm text-gu-muted">
                  {version.createdBy} · {time.format(version.createdAt)}
                </span>
              </td>
              <td className="px-2 py-2 text-right">
                {run ? `${run.summary.ready}/${run.summary.buildable}` : '-'}
              </td>
              <td className="px-2 py-2 text-right">
                {run?.summary.meanTurnsToReady != null
                  ? run.summary.meanTurnsToReady.toFixed(1)
                  : '-'}
              </td>
              <td className="px-2 py-2 text-right">
                {run ? `${run.summary.redirected}/${run.summary.shouldRedirect}` : '-'}
              </td>
              <td className="px-2 py-2 text-right">{run ? run.summary.wronglyRedirected : '-'}</td>
              <td
                className={`px-2 py-2 text-right ${(run?.summary.rejectionRate ?? 0) > 0.05 ? 'font-extrabold text-gu-red' : ''}`}
              >
                {run?.summary.rejectionRate !== undefined
                  ? `${Math.round(run.summary.rejectionRate * 100)}%`
                  : '-'}
              </td>
              <td className="px-2 py-2 text-sm">
                {running.includes(version.id) ? (
                  <span className="text-gu-orange">running…</span>
                ) : run ? (
                  <>
                    <Link
                      href={`/admin/prompts/runs/${run.id}`}
                      className="text-gu-blue hover:underline"
                    >
                      {run.model} · {run.summary.personas} kids · ${run.costUsd.toFixed(2)}
                    </Link>
                    <br />
                    <span className="text-gu-muted">{time.format(run.createdAt)}</span>
                  </>
                ) : (
                  '-'
                )}
              </td>
              <td className="px-2 py-2">
                <span className="flex flex-wrap gap-1">
                  <Link
                    href={`/admin/prompts/${version.id}`}
                    className={`${BUTTON} flex items-center`}
                  >
                    Test
                  </Link>
                  <Link
                    href={`/admin/prompts/new?from=${version.id}`}
                    className={`${BUTTON} flex items-center`}
                  >
                    Edit as new
                  </Link>
                  {!version.active && (
                    <form action={activatePromptAction}>
                      <input type="hidden" name="versionId" value={version.id} />
                      <button className={BUTTON}>Make live</button>
                    </form>
                  )}
                  <form action={runSimAction} className="flex items-center gap-1">
                    <input type="hidden" name="versionId" value={version.id} />
                    <select
                      name="count"
                      defaultValue="5"
                      className="min-h-target rounded-button bg-gu-card px-2"
                      aria-label="Kids to simulate"
                    >
                      <option value="5">5 kids</option>
                      <option value="15">15 kids</option>
                      <option value="50">all</option>
                    </select>
                    <select
                      name="model"
                      defaultValue="dev"
                      className="min-h-target rounded-button bg-gu-card px-2"
                      aria-label="Model"
                    >
                      <option value="dev">dev model</option>
                      {keySet && <option value="real">Claude (costs money)</option>}
                    </select>
                    <button className={BUTTON}>Run sim</button>
                  </form>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-gu-muted">
        Runs with the dev model only check the plumbing (it ignores the prompt). Use Claude to
        measure a prompt. The simulator uses the benchmark kids in{' '}
        <code>benchmark/ideas/ideas.json</code>.
      </p>
    </main>
  );
}
