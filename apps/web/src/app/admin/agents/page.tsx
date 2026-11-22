import type { ReactNode } from 'react';
import { agentsOverview } from '@/admin/agents';
import { requireAdmin } from '@/admin/server';
import { decideApprovalAction, makeBriefAction } from './actions';

export const dynamic = 'force-dynamic';

const OWNER = { Matt: 'Matt', Tyler: 'Tyler', both: 'Matt and Tyler' } as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex flex-col gap-3" data-testid={id}>
      <h2 className="font-gu-display text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** The brief's Markdown, drawn simply: headings, bullets and the italic dry-run line. */
function Brief({ markdown }: { markdown: string }) {
  const blocks: ReactNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (items.length)
      blocks.push(
        <ul key={blocks.length} className="ml-5 list-disc text-[15px]">
          {items.map((i, n) => (
            <li key={n}>{i}</li>
          ))}
        </ul>,
      );
    items = [];
  };
  for (const line of markdown.split('\n')) {
    if (line.startsWith('- ')) {
      items.push(line.slice(2));
      continue;
    }
    flush();
    if (line.startsWith('# '))
      blocks.push(
        <h3 key={blocks.length} className="font-gu-display text-lg font-semibold">
          {line.slice(2)}
        </h3>,
      );
    else if (line.startsWith('## '))
      blocks.push(
        <h4 key={blocks.length} className="mt-2 font-bold">
          {line.slice(3)}
        </h4>,
      );
    else if (/^_.*_$/.test(line))
      blocks.push(
        <p key={blocks.length} className="text-sm italic text-gu-muted">
          {line.slice(1, -1)}
        </p>,
      );
  }
  flush();
  return <div className="flex flex-col gap-1">{blocks}</div>;
}

/**
 * The company's business agents (AGENTS.md), for the owners only: what each agent does and
 * what it's waiting for, the approval queue (only a person decides), the chief of staff's weekly
 * brief, and the change log. Agents run in dry run until the owners decide where they run.
 */
export default async function AdminAgents({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { error } = await searchParams;
  const o = agentsOverview();
  const date = (iso: string) => iso.slice(0, 16).replace('T', ' ');
  return (
    <main className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-gu-display text-3xl font-bold">Company agents</h1>
        <p className="text-gu-muted">
          The agents that run Sparkplay as a business (<code>AGENTS.md</code>). Internal: only
          admins see this page. Agents run in dry run for now: they write what they would do, and
          nothing reaches anyone until where they run is decided and each gets its tools.
        </p>
        {error && (
          <p role="alert" className="rounded-xl bg-gu-amber-bg px-4 py-2 text-gu-amber">
            {error}
          </p>
        )}
      </div>

      <Section id="approvals" title={`Approvals waiting (${o.pending.length})`}>
        {o.pending.length === 0 ? (
          <p className="text-gu-muted">Nothing is waiting for you.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {o.pending.map((a) => (
              <li
                key={a.id}
                className="flex flex-col gap-2 rounded-card border border-gu-line bg-gu-card p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-bold">{a.summary}</p>
                  <p className="text-sm text-gu-muted">
                    {a.agent} · {a.level} · for {OWNER[a.owner]} · {date(a.createdAt)}
                  </p>
                  {a.details && <p className="mt-1 text-sm">{a.details}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  {(['approved', 'declined'] as const).map((decision) => (
                    <form key={decision} action={decideApprovalAction}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="decision" value={decision} />
                      <button
                        type="submit"
                        className={`min-h-target-sm rounded-button px-4 font-bold ${
                          decision === 'approved'
                            ? 'bg-gu-blue text-white'
                            : 'border border-gu-line bg-gu-card'
                        }`}
                      >
                        {decision === 'approved' ? 'Approve' : 'Decline'}
                      </button>
                    </form>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
        {o.decided.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold">Recent decisions</summary>
            <ul className="mt-2 flex flex-col gap-1">
              {o.decided.map((a) => (
                <li key={a.id}>
                  <b>{a.status === 'approved' ? 'Approved' : 'Declined'}</b>: {a.summary} ({a.agent}
                  {a.decidedBy ? `, by ${a.decidedBy}` : ''}
                  {a.decidedAt ? `, ${date(a.decidedAt)}` : ''})
                </li>
              ))}
            </ul>
          </details>
        )}
      </Section>

      <Section id="brief" title="Weekly brief">
        <div className="flex flex-wrap items-center gap-3">
          <form action={makeBriefAction}>
            <button
              type="submit"
              className="min-h-target-sm rounded-button bg-gu-blue px-4 font-bold text-white"
            >
              Make a new brief
            </button>
          </form>
          <span className="text-sm text-gu-muted">
            Free: the chief of staff makes it from the repo. It isn&apos;t sent anywhere yet.
          </span>
        </div>
        {o.brief ? (
          <article className="rounded-card border border-gu-line bg-gu-card p-5">
            <Brief markdown={o.brief.markdown} />
          </article>
        ) : (
          <p className="text-gu-muted">No brief yet.</p>
        )}
      </Section>

      <Section id="agents" title={`Agents (${o.agents.length})`}>
        <ul className="grid gap-4 md:grid-cols-2">
          {o.agents.map((a) => (
            <li
              key={a.name}
              className="flex flex-col gap-2 rounded-card border border-gu-line bg-gu-card p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-gu-display text-lg font-semibold">
                  {a.name.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())}
                </h3>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    a.waiting.length
                      ? 'bg-gu-amber-bg text-gu-amber'
                      : 'bg-gu-green-bg text-gu-green'
                  }`}
                >
                  {a.waiting.length ? 'Dry run only' : 'Ready'}
                </span>
              </div>
              <p className="text-sm text-gu-muted">
                Owner: {OWNER[a.config.owner]} · {a.config.level} · starts {a.config.starts}
              </p>
              <p className="text-sm">Runs: {a.schedule.words}</p>
              <ul className="flex flex-col gap-1 text-sm">
                {a.config.tools.map((t) => (
                  <li key={t.name}>
                    <span aria-hidden="true">{t.status === 'available' ? '✅' : '⏳'}</span>{' '}
                    <b>{t.name}</b> ({t.access}): {t.scope}
                    {t.waitingFor && (
                      <span className="block pl-6 text-gu-amber">Needs: {t.waitingFor}</span>
                    )}
                  </li>
                ))}
              </ul>
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold">Its instructions</summary>
                <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-gu-soft p-3 font-sans">
                  {a.prompt}
                </pre>
              </details>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="changes" title="Change log">
        {o.changes.length === 0 ? (
          <p className="text-gu-muted">Nothing yet.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {o.changes.map((c, i) => (
              <li key={i}>
                <span className="text-gu-muted">{date(c.at)}</span> · <b>{c.agent}</b>: {c.what}{' '}
                {c.dryRun ? (
                  <span className="rounded-full bg-gu-soft px-2 text-xs font-bold">dry run</span>
                ) : (
                  `(approved: ${c.approvedBy})`
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </main>
  );
}
