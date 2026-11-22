/**
 * The chief of staff's weekly brief (AGENTS.md): one page for Matt and Tyler with the decisions
 * they need to make, approvals waiting, what shipped, the numbers, what's next, and which agents
 * are waiting for access. Made in plain code from the repo and the agent store, so it costs
 * nothing and every line can be traced to a file or a commit.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Agent } from './agent.js';
import type { AgentStore, Approval } from './store.js';

export interface BriefFacts {
  date: string;
  since: string;
  /** Open decisions (PLANNING section 11) and tasks waiting on the owners (TASKS). */
  decisions: string[];
  approvals: Approval[];
  /** Pull requests merged since `since`. */
  shipped: { number: number; title: string }[];
  /** The latest looks benchmark run. */
  benchmark?: {
    folder: string;
    variant?: string;
    built: number;
    total: number;
    meanLooks: number | null;
    costUsd: number;
  };
  /** The first unchecked tasks of the build plan. */
  next: string[];
  waiting: { agent: string; tools: string[] }[];
}

/** Section `heading`'s bullet lines in a Markdown file. */
function bullets(text: string, heading: RegExp): string[] {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => heading.test(l));
  if (start === -1) return [];
  const out: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,3} /.test(line)) break;
    const m = /^- (?:\[ \] )?(.+)/.exec(line);
    if (m) out.push(m[1]!.trim());
  }
  return out;
}

/**
 * A task line, shortened: brackets and bold dropped, then its first sentence, cut at a colon
 * unless what comes before it is too short to stand alone ("Needs API credit: ...").
 */
export function short(task: string): string {
  const plain = task
    .replace(/\*\*/g, '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/`/g, '');
  const sentence = plain.split(/(?<=\.)\s/)[0]!.replace(/\.$/, '');
  const [head = '', ...rest] = sentence.split(/:\s/);
  const text = head.length >= 25 || rest.length === 0 ? head : sentence;
  return text.length > 160 ? `${text.slice(0, 157)}...` : text;
}

/** The same decision, worded as a task ("Decide where...") or a question ("Where..."). */
const sameDecision = (a: string, b: string) => {
  const key = (s: string) =>
    s
      .toLowerCase()
      .replace(/^decide\s+/, '')
      .slice(0, 24);
  return key(a) === key(b);
};

export function mergedSince(repo: string, since: string): { number: number; title: string }[] {
  let log: string;
  try {
    log = execFileSync('git', ['log', '--merges', `--since=${since}`, '--format=%s%x1f%b%x1e'], {
      cwd: repo,
      encoding: 'utf8',
    });
  } catch {
    return [];
  }
  return log
    .split('\x1e')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry) => {
      const [subject = '', body = ''] = entry.split('\x1f');
      const m = /Merge pull request #(\d+)/.exec(subject);
      return m ? [{ number: Number(m[1]), title: body.trim().split('\n')[0] ?? '' }] : [];
    });
}

function latestLooks(repo: string): BriefFacts['benchmark'] {
  const dir = join(repo, 'benchmark', 'looks');
  if (!existsSync(dir)) return undefined;
  const folder = readdirSync(dir)
    .filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d) && existsSync(join(dir, d, 'results.json')))
    .sort()
    .at(-1);
  if (!folder) return undefined;
  const run = JSON.parse(readFileSync(join(dir, folder, 'results.json'), 'utf8')) as {
    variant?: string;
    entries: { outcome: string; score: number | null; costUsd: number }[];
  };
  const scores = run.entries.flatMap((e) => (e.score === null ? [] : [e.score]));
  return {
    folder,
    ...(run.variant && { variant: run.variant }),
    built: run.entries.filter((e) => e.outcome === 'pass').length,
    total: run.entries.length,
    meanLooks: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
    costUsd: run.entries.reduce((n, e) => n + e.costUsd, 0),
  };
}

/** Gathers the brief's facts from the repo, the store and the agent folders. */
export function briefFacts(options: {
  repo: string;
  store: AgentStore;
  agents: Agent[];
  now?: Date;
}): BriefFacts {
  const now = options.now ?? new Date();
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const planning = readFileSync(join(options.repo, 'PLANNING.md'), 'utf8');
  const tasks = readFileSync(join(options.repo, 'TASKS.md'), 'utf8');
  const owners = tasks
    .split('\n')
    .filter(
      (l) => /^- \[ \]/.test(l) && /\b(Decide|needs? (Matt|Tyler|the owners)|with Matt)\b/i.test(l),
    )
    .map((l) => short(l.replace(/^- \[ \] /, '')));
  const plan = tasks.slice(tasks.indexOf('### Build plan'));
  const next = plan
    .split('\n')
    .filter((l) => /^- \[ \]/.test(l))
    .slice(0, 3)
    .map((l) => short(l.replace(/^- \[ \] /, '')));
  const benchmark = latestLooks(options.repo);
  return {
    date: now.toISOString().slice(0, 10),
    since: since.toISOString().slice(0, 10),
    decisions: [...bullets(planning, /^## 11\. Open decisions/), ...owners].filter(
      (d, i, all) => all.findIndex((e) => sameDecision(d, e)) === i,
    ),
    approvals: options.store.approvals('pending'),
    shipped: mergedSince(options.repo, since.toISOString()),
    ...(benchmark && { benchmark }),
    next,
    waiting: options.agents
      .filter((a) => a.waiting.length > 0)
      .map((a) => ({ agent: a.name, tools: a.waiting.map((t) => `${t.name} (${t.waitingFor})`) })),
  };
}

const OWNER_NAME = { Matt: 'Matt', Tyler: 'Tyler', both: 'Matt and Tyler' } as const;

export function briefMarkdown(f: BriefFacts, dryRun: boolean): string {
  const list = (items: string[], empty: string) =>
    items.length ? items.map((i) => `- ${i}`) : [`- ${empty}`];
  const b = f.benchmark;
  return [
    `# Weekly brief, ${f.date}`,
    '',
    dryRun
      ? '_Dry run: the chief of staff made this from the repo and sent it to no one._'
      : '_From the chief of staff._',
    '',
    '## Decisions needed',
    ...list(f.decisions, 'None this week.'),
    '',
    '## Approvals waiting',
    ...list(
      f.approvals.map((a) => `${OWNER_NAME[a.owner]}: ${a.summary} (${a.agent}, ${a.level})`),
      'Nothing is waiting.',
    ),
    '',
    `## Shipped since ${f.since} (${f.shipped.length} pull ${f.shipped.length === 1 ? 'request' : 'requests'})`,
    ...list(
      f.shipped.map((p) => `#${p.number}: ${p.title}`),
      'Nothing merged.',
    ),
    '',
    '## Numbers',
    ...(b
      ? [
          `- Latest looks benchmark (${b.folder}${b.variant ? `, ${b.variant}` : ''}): built ${b.built} of ${b.total}, mean looks ${b.meanLooks === null ? '-' : b.meanLooks.toFixed(1)}/10, $${b.costUsd.toFixed(2)}`,
        ]
      : ['- No benchmark runs yet.']),
    '- Revenue, CAC, AI cost per family and churn: not connected yet (see "Agents waiting for access").',
    '',
    '## Next up in engineering',
    ...list(f.next, 'The build plan is done.'),
    '',
    '## Agents waiting for access',
    ...list(
      f.waiting.map((w) => `${w.agent}: ${w.tools.join('; ')}`),
      'Every agent has what it needs.',
    ),
    '',
  ].join('\n');
}
