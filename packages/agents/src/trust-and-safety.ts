/**
 * The trust and safety agent (AGENTS.md, level "human decides"): reads the safety events nobody
 * has reviewed yet (Pixel's flags, refusals, redirects and removed personal information), sorts
 * them into a review queue for the human reviewer, spots patterns, and prepares a case in the
 * approval queue for everything a person must decide. It decides nothing itself.
 *
 * Kids appear by age and a letter for this run ("kid A, age 8"): the query never reads names.
 * The database is read through `query`, so the CLI can read a copy of the app's dev database
 * (PGlite) and tests can pass rows directly.
 */
import type { AgentStore, Approval } from './store.js';

/** One unreviewed safety event, as the query returns it. */
export interface SafetyItem {
  id: string;
  /** Pixel's `SafetyEvent.kind`: flag, refuse, redirect or personal-info. */
  kind: string;
  /** Pixel's note (no personal information: Pixel removes it first). */
  detail: string;
  turn: number | null;
  createdAt: Date;
  kidId: string;
  kidAge: number;
  gameId: string | null;
  gameTitle: string | null;
  gameStatus: string | null;
}

/** Kinds moderation raises for review, most serious first. Model errors are engineering's. */
export const REVIEW_KINDS = ['flag', 'refuse', 'redirect', 'personal-info'] as const;

/** Unreviewed safety events with the kid's age and the game; never names or parents. */
export const FLAGGED_SQL = `
select e.id, e.kind, e.detail, e.turn, e.created_at, e.kid_id, k.age as kid_age,
       e.game_id, g.title as game_title, g.status as game_status
from safety_events e
join kids k on k.id = e.kid_id
left join games g on g.id = e.game_id
where e.reviewed_at is null and e.kind in (${REVIEW_KINDS.map((k) => `'${k}'`).join(', ')})
order by e.created_at asc
limit 500`;

export type Query = (sql: string) => Promise<Record<string, unknown>[]>;

interface FlaggedRow {
  id: string;
  kind: string;
  detail: string;
  turn: number | null;
  created_at: string | Date;
  kid_id: string;
  kid_age: number;
  game_id: string | null;
  game_title: string | null;
  game_status: string | null;
}

export async function readFlagged(query: Query): Promise<SafetyItem[]> {
  const rows = (await query(FLAGGED_SQL)) as unknown as FlaggedRow[];
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    detail: r.detail,
    turn: r.turn ?? null,
    createdAt: new Date(r.created_at),
    kidId: r.kid_id,
    kidAge: Number(r.kid_age),
    gameId: r.game_id ?? null,
    gameTitle: r.game_title ?? null,
    gameStatus: r.game_status ?? null,
  }));
}

/** Refusals or flags for one kid (or one game) within a week that make a pattern. */
export const PATTERN_COUNT = 3;
const WEEK_MS = 7 * 24 * 3600 * 1000;

export interface Pattern {
  /** "kid A, age 8" or the game's title. */
  who: string;
  what: 'kid' | 'game';
  count: number;
  eventIds: string[];
}

export interface ReviewQueue {
  date: string;
  /** Flags: possibly a child's safety; a person decides. */
  urgent: SafetyItem[];
  patterns: Pattern[];
  /**
   * Launched games caught up in a pattern, one item each (the newest event): hidden and sharing
   * paused while a person reviews (in a dry run, logged). A single refusal pauses nothing: Pixel
   * already kept it out of the game.
   */
  pause: SafetyItem[];
  /** Everything else, by kind. */
  rest: Record<string, SafetyItem[]>;
  /** Kid id to its label for this run. */
  labels: Map<string, string>;
  total: number;
}

/** Sorts unreviewed events into the reviewer's queue. */
export function reviewQueue(items: SafetyItem[], now = new Date()): ReviewQueue {
  const sorted = [...items].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const labels = new Map<string, string>();
  for (const item of sorted)
    if (!labels.has(item.kidId)) labels.set(item.kidId, letter(labels.size));
  const label = (item: SafetyItem) => `kid ${labels.get(item.kidId)}, age ${item.kidAge}`;

  const serious = sorted.filter(
    (i) =>
      (i.kind === 'flag' || i.kind === 'refuse') &&
      now.getTime() - i.createdAt.getTime() <= WEEK_MS,
  );
  const patterns: Pattern[] = [];
  const group = (key: (i: SafetyItem) => string | null, what: Pattern['what']) => {
    const by = new Map<string, SafetyItem[]>();
    for (const i of serious) {
      const k = key(i);
      if (k) by.set(k, [...(by.get(k) ?? []), i]);
    }
    for (const list of by.values())
      if (list.length >= PATTERN_COUNT)
        patterns.push({
          who: what === 'kid' ? label(list[0]!) : `"${list[0]!.gameTitle ?? 'untitled'}"`,
          what,
          count: list.length,
          eventIds: list.map((i) => i.id),
        });
  };
  group((i) => i.kidId, 'kid');
  group((i) => i.gameId, 'game');

  const rest: Record<string, SafetyItem[]> = {};
  for (const i of sorted.filter((i) => i.kind !== 'flag')) (rest[i.kind] ??= []).push(i);
  return {
    date: now.toISOString().slice(0, 10),
    urgent: sorted.filter((i) => i.kind === 'flag'),
    patterns,
    pause: pausedGames(sorted, patterns),
    rest,
    labels,
    total: sorted.length,
  };
}

function pausedGames(items: SafetyItem[], patterns: Pattern[]): SafetyItem[] {
  const ids = new Set(patterns.flatMap((p) => p.eventIds));
  const byGame = new Map<string, SafetyItem>();
  for (const i of items)
    if (ids.has(i.id) && i.gameId && i.gameStatus === 'launched') byGame.set(i.gameId, i);
  return [...byGame.values()];
}

function letter(n: number): string {
  let s = '';
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

const KIND_WORDS: Record<string, string> = {
  refuse: 'Refused',
  redirect: 'Redirected',
  'personal-info': 'Personal information removed',
};

/** The review queue for the human reviewer. */
export function reviewMarkdown(q: ReviewQueue, dryRun: boolean, source: string): string {
  const line = (i: SafetyItem) =>
    `- ${i.createdAt.toISOString().slice(0, 16).replace('T', ' ')} UTC, kid ${q.labels.get(i.kidId)}, age ${i.kidAge}` +
    `${i.gameTitle ? `, game "${i.gameTitle}"${i.gameStatus ? ` (${i.gameStatus})` : ''}` : ''}` +
    `${i.turn != null ? `, turn ${i.turn}` : ''}: ${oneLine(i.detail)} (event \`${i.id}\`)`;
  const out = [
    `# Trust and safety review queue, ${q.date}${dryRun ? ' (dry run)' : ''}`,
    '',
    `From ${source}. ${q.total} unreviewed item${q.total === 1 ? '' : 's'}. Review and mark each one in the admin view (\`/admin/safety\`). Kids are named by age and a letter for this queue only.`,
    '',
    '## Urgent: a person decides',
    '',
    q.urgent.length
      ? "Pixel flagged these as possibly about a child's safety or wellbeing. Each is a case in the approval queue for the human reviewer. Nothing was done and no one was contacted."
      : 'No flags waiting.',
    ...(q.urgent.length ? ['', ...q.urgent.map(line)] : []),
    '',
    '## Patterns',
    '',
    q.patterns.length
      ? `${PATTERN_COUNT} or more refusals or flags in a week (each is a case for the reviewer):`
      : 'None this week.',
    ...q.patterns.map(
      (p) => `- ${p.what === 'kid' ? p.who : `Game ${p.who}`}: ${p.count} refusals or flags`,
    ),
    '',
    '## Paused while reviewed',
    '',
    q.pause.length
      ? `Launched games caught up in a pattern. The agent hides each game and pauses its sharing until a person reviews it${dryRun ? ' (dry run: logged, not done)' : ''}.`
      : 'Nothing to pause.',
    ...q.pause.map(line),
  ];
  for (const kind of REVIEW_KINDS.filter((k) => k !== 'flag')) {
    const list = q.rest[kind] ?? [];
    if (!list.length) continue;
    out.push('', `## ${KIND_WORDS[kind]} (${list.length})`, '', ...list.map(line));
  }
  return out.join('\n') + '\n';
}

const oneLine = (s: string) => {
  const flat = s.replace(/\s+/g, ' ').trim();
  return flat.length > 200 ? `${flat.slice(0, 199)}…` : flat;
};

/**
 * Queues a case for the human reviewer for every flag and pattern not already waiting, and logs
 * what the agent would do on its own. Returns the new cases.
 */
export function queueCases(
  store: AgentStore,
  q: ReviewQueue,
  dryRun: boolean,
  now = new Date(),
): Approval[] {
  const waiting = store
    .approvals('pending')
    .filter((a) => a.agent === 'trust-and-safety')
    .map((a) => a.details ?? '');
  const already = (key: string) => waiting.some((d) => d.includes(key));
  const added: Approval[] = [];
  const queue = (summary: string, details: string, key: string) => {
    if (already(key)) return;
    added.push(
      store.queueApproval(
        { agent: 'trust-and-safety', owner: 'Matt', level: 'human decides', summary, details },
        now,
      ),
    );
  };
  for (const i of q.urgent) {
    const who = `kid ${q.labels.get(i.kidId)}, age ${i.kidAge}`;
    queue(
      `Safety flag to review (${who})`,
      `Pixel flagged: ${oneLine(i.detail)}${i.gameTitle ? ` Game "${i.gameTitle}".` : ''} ${i.createdAt.toISOString()}. The human reviewer decides what happens; the agent took no action. Review at /admin/safety?kind=flag. event ${i.id}`,
      `event ${i.id}`,
    );
  }
  for (const p of q.patterns)
    queue(
      `Possible abuse pattern: ${p.what === 'kid' ? p.who : `game ${p.who}`}, ${p.count} in a week`,
      `${p.count} refusals or flags within a week. Decide whether anything more is needed (only a person can ban an account or report to authorities). events ${p.eventIds.join(', ')}`,
      `events ${p.eventIds.join(', ')}`,
    );
  const logged = store
    .changes()
    .filter((c) => c.agent === 'trust-and-safety' && c.dryRun === dryRun)
    .map((c) => c.what);
  for (const i of q.pause.filter((i) => !logged.some((w) => w.includes(`game ${i.gameId}`))))
    store.logChange(
      {
        agent: 'trust-and-safety',
        what: `${dryRun ? 'Would hide' : 'Hid'} game "${i.gameTitle ?? 'untitled'}" and pause its sharing while its refusals are reviewed (game ${i.gameId})`,
        approvedBy: 'runs on its own (AGENTS.md: removes flagged content and pauses sharing)',
        dryRun,
      },
      now,
    );
  return added;
}
