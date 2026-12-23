/**
 * The weekly brief in the roadmap's format (docs/ROADMAP.md, "What the orchestrator does"): under
 * 200 words, with what merged, the scoreboard (section 5), money spent, gates waiting on an owner
 * (section 3, plus the agents' approval queue), open pull requests and what's next. The chief of
 * staff folds the orchestrator's status into it: the roadmap, `benchmark/HISTORY.md`, open pull
 * requests and the approval queue. Plain code, so it costs nothing and every line can be traced
 * to a file, a commit or a pull request.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BriefFacts } from './chief-of-staff.js';
import {
  benchmarkCredits,
  benchmarkSpend,
  monthlyBudgetUsd,
  monthOf,
  monthSpend,
  spendLines,
  type MakerCredits,
  type MonthSpend,
  type SpendSource,
} from './spend.js';

export const BRIEF_WORD_LIMIT = 200;

export interface ScoreRow {
  number: string;
  today: string;
  target: string;
}

export interface Gate {
  id: string;
  decision: string;
  who: string;
}

export interface HistoryRow {
  date: string;
  run: string;
  ideas: number;
  passed: number;
  firstTry: number | null;
  falseFailures: number | null;
  meanLooks: number | null;
  costUsd: number | null;
}

export interface OpenPr {
  number: number;
  title: string;
  draft: boolean;
}

export interface WeeklyFacts {
  date: string;
  since: string;
  merged: BriefFacts['shipped'];
  scoreboard: ScoreRow[];
  /**
   * Benchmark runs in `benchmark/HISTORY.md` dated in the week, the monthly budget, and the
   * month's model spend against it (the app's logged spend plus benchmarks; `spend.ts`).
   */
  spent: { benchmarksUsd: number; runs: number; budgetPerMonthUsd?: number; month?: MonthSpend };
  gates: Gate[];
  approvals: BriefFacts['approvals'];
  /** Undefined when GitHub couldn't be read. */
  openPrs?: OpenPr[];
  next: string[];
}

/** The rows of the first Markdown table after `heading`, as cells (header and rule dropped). */
export function tableAfter(text: string, heading: RegExp): string[][] {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => heading.test(l));
  if (start === -1) return [];
  const rows: string[][] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,3} /.test(line)) break;
    if (!line.startsWith('|')) {
      if (rows.length) break;
      continue;
    }
    rows.push(
      line
        .slice(1, line.endsWith('|') ? -1 : undefined)
        .split('|')
        .map((c) => c.trim()),
    );
  }
  return rows.slice(2);
}

const num = (cell: string | undefined): number | null => {
  const m = /-?\d+(\.\d+)?/.exec(cell ?? '');
  return m ? Number(m[0]) : null;
};

/** `benchmark/HISTORY.md`'s rows, oldest first. */
export function historyRows(text: string): HistoryRow[] {
  return tableAfter(text, /^# Benchmark history/).flatMap(([date = '', , run = '', ...rest]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
    const [ideas, passed, firstTry, falseFailures, looks, cost] = rest;
    return [
      {
        date,
        run,
        ideas: num(ideas) ?? 0,
        passed: num(passed) ?? 0,
        firstTry: num(firstTry),
        falseFailures: num(falseFailures),
        meanLooks: num(looks),
        costUsd: num(cost?.replace('$', '')),
      },
    ];
  });
}

/**
 * The roadmap's scoreboard, with the numbers the latest benchmark row measures taken from that row
 * (the roadmap's "Today" column is written by hand and can lag behind).
 */
export function scoreboard(roadmap: string, latest?: HistoryRow): ScoreRow[] {
  const rows = tableAfter(roadmap, /^## 5\. Scoreboard/).map(
    ([number = '', today = '', target = '']) => ({
      number,
      today,
      target,
    }),
  );
  if (!latest) return rows;
  const { ideas, passed } = latest;
  const measured: [RegExp, string | null][] = [
    [/passing QA/i, `${Math.round((100 * passed) / ideas)}% (${passed}/${ideas})`],
    [/first-try/i, latest.firstTry === null ? null : `${latest.firstTry}/${ideas}`],
    [/false failures/i, latest.falseFailures === null ? null : `${latest.falseFailures}/${ideas}`],
    [/^looks$/i, latest.meanLooks === null ? null : latest.meanLooks.toFixed(1)],
    [
      /cost per launched game/i,
      latest.costUsd === null || passed === 0 ? null : `$${(latest.costUsd / passed).toFixed(2)}`,
    ],
  ];
  return rows.map((row) => {
    const today = measured.find(([re]) => re.test(row.number))?.[1];
    return today ? { ...row, today } : row;
  });
}

/** Gates in the roadmap that still wait on a person (a gate marked "Done" is left out). */
export function openGates(roadmap: string): Gate[] {
  return tableAfter(roadmap, /^## 3\. Gates/).flatMap(([id = '', decision = '', who = '']) =>
    /^G\d+$/.test(id) && !/^done\b/i.test(decision) ? [{ id, decision, who }] : [],
  );
}

/** The month's model budget, from gate G1 ("$150 a month"). */
export function monthlyBudget(roadmap: string): number | undefined {
  const g1 = tableAfter(roadmap, /^## 3\. Gates/).find(([id]) => id === 'G1');
  const m = /\$(\d+) a month/.exec(g1?.[1] ?? '');
  return m ? Number(m[1]) : undefined;
}

/** `owner/name` of the repo's GitHub origin, if it has one. */
export function githubSlug(repo: string): string | undefined {
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], {
      cwd: repo,
      encoding: 'utf8',
    });
    return /github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\s*$/.exec(url)?.[1];
  } catch {
    return undefined;
  }
}

/**
 * Open pull requests, read with the GitHub CLI (`gh api`, read only). Undefined when there is no
 * GitHub origin, no `gh` or no access: the brief then says it couldn't read them.
 */
export function openPullRequests(repo: string): OpenPr[] | undefined {
  const slug = githubSlug(repo);
  if (!slug) return undefined;
  try {
    const out = execFileSync('gh', ['api', `repos/${slug}/pulls?state=open&per_page=100`], {
      cwd: repo,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 20_000,
    });
    return (JSON.parse(out) as { number: number; title: string; draft?: boolean }[]).map((p) => ({
      number: p.number,
      title: p.title,
      draft: p.draft ?? false,
    }));
  } catch {
    return undefined;
  }
}

/** Gathers the weekly brief's facts: the chief of staff's facts plus the orchestrator's status. */
export function weeklyFacts(options: {
  repo: string;
  facts: BriefFacts;
  openPrs?: () => OpenPr[] | undefined;
  /** The app's spend this month by source (`readAppSpend`); undefined when it couldn't be read. */
  appSpend?: Partial<Record<SpendSource, number>>;
  /** The app's 3D maker credits this month (`readAppCredits`); undefined when unreadable. */
  appCredits?: MakerCredits | undefined;
  env?: Record<string, string | undefined>;
}): WeeklyFacts {
  const { repo, facts } = options;
  const roadmap = readFileSync(join(repo, 'docs', 'ROADMAP.md'), 'utf8');
  const historyText = readFileSync(join(repo, 'benchmark', 'HISTORY.md'), 'utf8');
  const history = historyRows(historyText);
  const week = history.filter((r) => r.date >= facts.since && r.date <= facts.date);
  const budget = monthlyBudgetUsd(options.env ?? process.env, monthlyBudget(roadmap));
  const month = monthOf(facts.date);
  const prs = (options.openPrs ?? (() => openPullRequests(repo)))();
  return {
    date: facts.date,
    since: facts.since,
    merged: facts.shipped,
    scoreboard: scoreboard(roadmap, history.at(-1)),
    spent: {
      benchmarksUsd: week.reduce((n, r) => n + (r.costUsd ?? 0), 0),
      runs: week.length,
      budgetPerMonthUsd: budget,
      month: monthSpend({
        month,
        app: options.appSpend,
        benchmarksUsd: benchmarkSpend(historyText, month).usd,
        budgetUsd: budget,
        appCredits: options.appCredits,
        benchmarkCredits: benchmarkCredits(historyText, month),
      }),
    },
    gates: openGates(roadmap),
    approvals: facts.approvals,
    ...(prs && { openPrs: prs }),
    next: facts.next,
  };
}

/** Roadmap work packages named in merged titles ("... (C2)", "... (roadmap B5)"), sorted. */
export function packagesMerged(merged: WeeklyFacts['merged']): string[] {
  const ids = merged.flatMap((p) => {
    const m = /\((?:roadmap )?([A-I]-?\d+[a-z]?)\)\s*$/.exec(p.title);
    return m ? [m[1]!] : [];
  });
  return [...new Set(ids)].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

/** Words a reader reads: tokens with a letter or a digit (Markdown marks don't count). */
export function wordCount(markdown: string): number {
  return markdown.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

const OWNER_NAME = { Matt: 'Matt', Tyler: 'Tyler', both: 'Matt and Tyler' } as const;

/** How many items each list shows before "and N more". */
interface Caps {
  merged: number;
  waiting: number;
  prs: number;
  next: number;
}

function render(f: WeeklyFacts, dryRun: boolean, caps: Caps): string {
  const list = (items: string[], empty: string, max: number) => {
    if (items.length === 0) return [`- ${empty}`];
    if (max === 0) return []; // the heading's count says how many; the details file lists them
    const shown = items.slice(0, max).map((i) => `- ${i}`);
    return items.length > max ? [...shown, `- and ${items.length - max} more`] : shown;
  };
  const { spent } = f;
  const waiting = [
    ...f.approvals.map((a) => `${OWNER_NAME[a.owner]}: ${a.summary} (${a.agent})`),
    ...f.gates.map((g) => `${g.id}, ${g.who}: ${g.decision}`),
  ];
  const packages = packagesMerged(f.merged);
  return [
    `# Weekly brief, ${f.date}`,
    '',
    dryRun ? '_Dry run: made from the repo, sent to no one._' : '_From the chief of staff._',
    '',
    `## Merged since ${f.since} (${f.merged.length})`,
    ...(packages.length ? [`- Roadmap packages: ${packages.join(', ')}`] : []),
    ...list(
      f.merged.map((p) => `#${p.number} ${p.title}`),
      'Nothing merged.',
      caps.merged,
    ),
    '',
    '## Scoreboard',
    ...f.scoreboard.map((s) => `- ${s.number}: ${s.today}; target ${s.target}`),
    '',
    '## Money spent',
    ...(spent.month ? spendLines(spent.month) : []),
    `- Benchmarks this week: $${spent.benchmarksUsd.toFixed(2)} in ${spent.runs} ${spent.runs === 1 ? 'run' : 'runs'}${spent.month || spent.budgetPerMonthUsd === undefined ? '' : ` (budget $${spent.budgetPerMonthUsd} a month)`}.`,
    '',
    `## Waiting on an owner (${waiting.length})`,
    ...list(waiting, 'Nothing is waiting.', caps.waiting),
    '',
    `## Open pull requests${f.openPrs ? ` (${f.openPrs.length})` : ''}`,
    ...(f.openPrs
      ? list(
          f.openPrs.map((p) => `#${p.number} ${p.title}${p.draft ? ' (draft)' : ''}`),
          'None.',
          caps.prs,
        )
      : ["- Couldn't read GitHub."]),
    '',
    '## Next',
    ...list(f.next, 'The build plan is done.', caps.next),
    '',
  ].join('\n');
}

/**
 * The brief, under `BRIEF_WORD_LIMIT` words: long lists show their first items and "and N more"
 * (the full lists are in the details file the dry run writes next to it).
 */
export function weeklyBriefMarkdown(f: WeeklyFacts, dryRun: boolean): string {
  // Lists shrink in this order: what merged (the roadmap packages line stays; the details file has
  // every pull request), then what's next, then what waits on an owner and open pull requests.
  const steps: Caps[] = [
    { merged: 5, waiting: 10, prs: 5, next: 3 },
    { merged: 3, waiting: 10, prs: 5, next: 3 },
    { merged: 0, waiting: 10, prs: 5, next: 3 },
    { merged: 0, waiting: 10, prs: 3, next: 2 },
    { merged: 0, waiting: 8, prs: 2, next: 1 },
    { merged: 0, waiting: 6, prs: 2, next: 1 },
    { merged: 0, waiting: 4, prs: 1, next: 1 },
    { merged: 0, waiting: 2, prs: 1, next: 1 },
    { merged: 0, waiting: 1, prs: 0, next: 1 },
  ];
  let text = '';
  for (const caps of steps) {
    text = render(f, dryRun, caps);
    if (wordCount(text) < BRIEF_WORD_LIMIT) return text;
  }
  return text;
}
