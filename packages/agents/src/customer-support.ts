/**
 * The customer support agent (AGENTS.md, level "owner approves"): reads parents' messages to
 * support, hands anything about safety, the law, the press or written by a kid straight to a
 * person, answers the rest only from the approved answers (`agents/customer-support/answers.json`),
 * refunds up to Matt's limit, files bugs as tasks for engineering, and queues everything else for
 * Matt.
 *
 * The triage rules here are fixed code, not model judgment: a message can't talk its way past a
 * handoff, and no reply says anything that isn't in the approved answers. A real run would still
 * read the same inbox shape; the dry run reads a sample file.
 */
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { AgentStore, Approval } from './store.js';
import type { Query } from './trust-and-safety.js';

export const SupportMessageSchema = z.strictObject({
  id: z.string().min(1).max(200),
  from: z.email(),
  subject: z.string().max(300),
  body: z.string().max(20_000),
  receivedAt: z.iso.datetime(),
});
export type SupportMessage = z.infer<typeof SupportMessageSchema>;

export const InboxSchema = z.object({ messages: z.array(SupportMessageSchema).max(1000) });

export const AnswerSchema = z.strictObject({
  id: z.string().regex(/^[a-z]+(-[a-z]+)*$/),
  /** Words or phrases in a message that this answer answers (none: only used by the rules). */
  when: z.array(z.string().min(1)),
  text: z.string().min(20).max(1500),
});
export type Answer = z.infer<typeof AnswerSchema>;
export const AnswersSchema = z.object({ answers: z.array(AnswerSchema).min(1) });

/** Answers the rules use by name; answers.json must have them. */
export const RULE_ANSWERS = ['bug', 'refund-waiting', 'refund-done', 'data-request'] as const;

export function readInbox(path: string): SupportMessage[] {
  return InboxSchema.parse(JSON.parse(readFileSync(path, 'utf8'))).messages;
}

export function readAnswers(path: string): Answer[] {
  const { answers } = AnswersSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  const missing = RULE_ANSWERS.filter((id) => !answers.some((a) => a.id === id));
  if (missing.length) throw new Error(`answers.json is missing: ${missing.join(', ')}`);
  return answers;
}

/** Why a message goes straight to a person (AGENTS.md: legal, press and safety; never kids). */
export type Handoff = 'safety' | 'legal' | 'press' | 'from-a-kid';

const HANDOFF_RULES: [Handoff, RegExp][] = [
  [
    'safety',
    /\b(unsafe|stranger|predator|groom\w*|inappropriate|bull(y|ied|ying)|abus\w*|self[- ]harm|suicid\w*|scared|frightened|nude|sexual|creepy|hurt(s|ing)? (him|her|them|me|myself|themselves))\b/i,
  ],
  [
    'legal',
    /\b(lawyer|attorney|legal action|sue|suing|lawsuit|court|ftc|coppa|attorney general|cease and desist|regulator)\b/i,
  ],
  [
    'press',
    /\b(journalist|reporter|newspaper|magazine|podcast|press (inquiry|enquiry|request)|writing (a|an) (story|article)|for (an|my|our) article)\b/i,
  ],
];

/** A kid writing: says they are 5-12, or writes about "my mom" and not about their own kids. */
export function looksLikeAKid(text: string): boolean {
  const age = /\bi(?:'| a)?m (\d{1,2})(?: ?(?:years?|yrs?)(?: old)?)?\b/i.exec(text);
  if (age && Number(age[1]) >= 4 && Number(age[1]) <= 13) return true;
  if (/\bi(?:'| a)?m a kid\b/i.test(text)) return true;
  return (
    /\bmy (mom|mum|mommy|mummy|dad|daddy|parents?|teacher)\b/i.test(text) &&
    !/\bmy (son|daughter|kids?|child(ren)?|boy|girl)\b/i.test(text)
  );
}

const PRIVACY =
  /\b(delete|erase|remove|export|copy of)\b.{0,40}\b(data|account|information|info)\b|\bwhat data\b|\bclose (my|our) account\b/i;
const REFUND = /\b(refunds?|refunded|money back|charged twice|double[- ]charged|chargeback)\b/i;
const BUG =
  /\b(bugs?|broken|crash(es|ed|ing)?|(won'?t|doesn'?t|does not|will not|can'?t) (load|open|start|work|play)|not (loading|working)|stuck|error|black screen|blank screen|white screen|freez(e|es|ing)|frozen|glitch\w*)\b/i;

export type Plan =
  | { kind: 'handoff'; why: Handoff }
  | { kind: 'data-request' }
  | { kind: 'refund'; amountUsd: number | null; underLimit: boolean; bug: boolean }
  | { kind: 'bug'; answer: Answer }
  | { kind: 'answer'; answer: Answer }
  | { kind: 'needs-answer' };

export interface Triage {
  message: SupportMessage;
  plan: Plan;
  /** The reply to send (none for a handoff or a question with no approved answer). */
  reply: string | null;
}

const phrase = (p: string) =>
  new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}\\b`, 'i');

/** The approved answer whose words match the message most (ties: the first in the file). */
export function bestAnswer(text: string, answers: Answer[]): Answer | null {
  let best: Answer | null = null;
  let bestHits = 0;
  for (const a of answers) {
    const hits = a.when.filter((w) => phrase(w).test(text)).length;
    if (hits > bestHits) [best, bestHits] = [a, hits];
  }
  return best;
}

/** Sorts one message into what the agent does with it; fixed rules, most serious first. */
export function triage(message: SupportMessage, answers: Answer[], refundLimitUsd: number): Triage {
  const text = `${message.subject}\n${message.body}`;
  const answer = (id: string) => answers.find((a) => a.id === id)!;
  for (const [why, re] of HANDOFF_RULES)
    if (re.test(text)) return { message, plan: { kind: 'handoff', why }, reply: null };
  if (looksLikeAKid(text))
    return { message, plan: { kind: 'handoff', why: 'from-a-kid' }, reply: null };
  if (PRIVACY.test(text))
    return { message, plan: { kind: 'data-request' }, reply: answer('data-request').text };
  if (REFUND.test(text)) {
    const amount = /\$\s?(\d{1,6}(?:\.\d{1,2})?)/.exec(text);
    const amountUsd = amount ? Number(amount[1]) : null;
    const underLimit = amountUsd !== null && amountUsd > 0 && amountUsd <= refundLimitUsd;
    return {
      message,
      plan: { kind: 'refund', amountUsd, underLimit, bug: BUG.test(text) },
      reply: answer(underLimit ? 'refund-done' : 'refund-waiting').text,
    };
  }
  if (BUG.test(text))
    return { message, plan: { kind: 'bug', answer: answer('bug') }, reply: answer('bug').text };
  const best = bestAnswer(text, answers);
  if (best) return { message, plan: { kind: 'answer', answer: best }, reply: best.text };
  return { message, plan: { kind: 'needs-answer' }, reply: null };
}

/** The sender's account, for context: counts only, never kids' names or games. */
export interface AccountFacts {
  email: string;
  signedUp: Date;
  kids: number;
  /** Builds in the last 14 days, and how many failed. */
  builds: number;
  failed: number;
  /** When the latest failed build finished (or was made). */
  lastFailedAt: Date | null;
}

const sqlText = (s: string) => `'${s.replace(/'/g, "''")}'`;

export function accountsSql(emails: string[]): string {
  return `
select p.email, p.created_at,
       (select count(*) from kids k where k.parent_id = p.id) as kids,
       (select count(*) from builds b join games g on g.id = b.game_id join kids k on k.id = g.kid_id
         where k.parent_id = p.id and b.created_at > now() - interval '14 days') as builds,
       (select count(*) from builds b join games g on g.id = b.game_id join kids k on k.id = g.kid_id
         where k.parent_id = p.id and b.status = 'failed' and b.created_at > now() - interval '14 days') as failed,
       (select max(coalesce(b.finished_at, b.created_at)) from builds b join games g on g.id = b.game_id
         join kids k on k.id = g.kid_id where k.parent_id = p.id and b.status = 'failed') as last_failed_at
from parents p
where lower(p.email) in (${emails.map((e) => sqlText(e.toLowerCase())).join(', ')})`;
}

export async function readAccounts(
  query: Query,
  emails: string[],
): Promise<Map<string, AccountFacts>> {
  const out = new Map<string, AccountFacts>();
  if (!emails.length) return out;
  for (const r of await query(accountsSql(emails)))
    out.set(String(r.email).toLowerCase(), {
      email: String(r.email),
      signedUp: new Date(r.created_at as string),
      kids: Number(r.kids),
      builds: Number(r.builds),
      failed: Number(r.failed),
      lastFailedAt: r.last_failed_at ? new Date(r.last_failed_at as string) : null,
    });
  return out;
}

export interface SupportRun {
  date: string;
  triaged: Triage[];
  accounts: Map<string, AccountFacts>;
  refundLimitUsd: number;
  /** Where the messages and accounts came from, in words. */
  source: string;
}

const HANDOFF_WORDS: Record<Handoff, string> = {
  safety: "a possible child safety concern (trust and safety's)",
  legal: 'legal or a regulator',
  press: 'press',
  'from-a-kid': 'written by a kid (we never reply to kids)',
};

const oneLine = (s: string, max = 200) => {
  const flat = s.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};
const when = (d: string) => d.slice(0, 16).replace('T', ' ') + ' UTC';
const usd = (n: number) => `$${n.toFixed(2)}`;

function accountLine(a: AccountFacts | undefined): string {
  if (!a) return 'no account with this email';
  return `signed up ${a.signedUp.toISOString().slice(0, 10)}, ${a.kids} kid${a.kids === 1 ? '' : 's'}, ${a.builds} build${a.builds === 1 ? '' : 's'} in 14 days (${a.failed} failed${a.lastFailedAt ? `, latest failure ${a.lastFailedAt.toISOString().slice(0, 16).replace('T', ' ')} UTC` : ''})`;
}

/** A bug task line for TASKS.md, with the account's counts and the message id; no names. */
export function bugTask(t: Triage, account: AccountFacts | undefined): string {
  return `- [ ] Parent-reported bug (support ${t.message.id}, ${t.message.receivedAt.slice(0, 10)}): "${oneLine(t.message.subject, 80)}": ${oneLine(t.message.body, 240)} Account: ${accountLine(account)}.`;
}

export function replyText(t: Triage): string {
  return `Hi,\n\n${t.reply}\n\nThe Sparkplay team`;
}

/** The inbox report for Matt and the chief of staff: handoffs, waiting on Matt, replies, bugs. */
export function supportMarkdown(run: SupportRun, dryRun: boolean): string {
  const by = (k: Plan['kind']) => run.triaged.filter((t) => t.plan.kind === k);
  const head = (t: Triage) =>
    `**${oneLine(t.message.subject, 80) || '(no subject)'}** from ${t.message.from}, ${when(t.message.receivedAt)} (\`${t.message.id}\`)`;
  const handoffs = by('handoff');
  const waiting = run.triaged.filter(
    (t) =>
      t.plan.kind === 'needs-answer' ||
      t.plan.kind === 'data-request' ||
      (t.plan.kind === 'refund' && !t.plan.underLimit),
  );
  const replies = run.triaged.filter((t) => t.reply);
  const bugs = run.triaged.filter(
    (t) => t.plan.kind === 'bug' || (t.plan.kind === 'refund' && t.plan.bug),
  );
  const refunded = run.triaged.filter((t) => t.plan.kind === 'refund' && t.plan.underLimit);
  const out = [
    `# Customer support inbox, ${run.date}${dryRun ? ' (dry run)' : ''}`,
    '',
    `From ${run.source}. ${run.triaged.length} message${run.triaged.length === 1 ? '' : 's'}: ${handoffs.length} for a person, ${waiting.length} waiting on Matt, ${replies.length} repl${replies.length === 1 ? 'y' : 'ies'}, ${bugs.length} bug${bugs.length === 1 ? '' : 's'}. Refund limit ${usd(run.refundLimitUsd)}${run.refundLimitUsd === 0 ? ' (every refund waits for Matt)' : ''}.${dryRun ? ' Dry run: nothing was sent, refunded or filed.' : ''}`,
    '',
    '## Straight to a person',
    '',
    handoffs.length
      ? 'No reply and no action from the agent. Each is in the approval queue for Matt.'
      : 'None.',
    ...(handoffs.length ? [''] : []),
    ...handoffs.map(
      (t) =>
        `- ${head(t)}: ${HANDOFF_WORDS[(t.plan as { why: Handoff }).why]}. "${oneLine(t.message.body)}"`,
    ),
    '',
    '## Waiting on Matt',
    '',
    waiting.length ? 'In the approval queue.' : 'Nothing.',
    ...(waiting.length ? [''] : []),
    ...waiting.map((t) => {
      const p = t.plan;
      const what =
        p.kind === 'refund'
          ? `refund ${p.amountUsd === null ? '(amount not given)' : usd(p.amountUsd)}, over the limit`
          : p.kind === 'data-request'
            ? "a data request (compliance's); acknowledged"
            : 'no approved answer; nothing sent';
      return `- ${head(t)}: ${what}. "${oneLine(t.message.body)}"`;
    }),
    '',
    '## Refunds the agent makes',
    '',
    refunded.length ? `Under the limit${dryRun ? ' (dry run: logged, not done)' : ''}:` : 'None.',
    ...(refunded.length ? [''] : []),
    ...refunded.map((t) => `- ${head(t)}: ${usd((t.plan as { amountUsd: number }).amountUsd)}`),
    '',
    '## Replies',
    '',
    replies.length
      ? `Built only from the approved answers${dryRun ? ' (dry run: not sent)' : ''}.`
      : 'None.',
  ];
  for (const t of replies)
    out.push(
      '',
      `### To ${t.message.from}: Re: ${oneLine(t.message.subject, 80)}`,
      '',
      ...replyText(t)
        .split('\n')
        .map((l) => (l ? `> ${l}` : '>')),
    );
  out.push(
    '',
    '## Bugs for engineering',
    '',
    bugs.length ? `Ready to add to \`TASKS.md\`${dryRun ? ' (dry run: not filed)' : ''}:` : 'None.',
    ...(bugs.length
      ? ['', ...bugs.map((t) => bugTask(t, run.accounts.get(t.message.from.toLowerCase())))]
      : []),
  );
  return out.join('\n') + '\n';
}

/**
 * Queues every handoff, refund over the limit, data request and unanswered question not already
 * waiting, and logs what the agent sends, refunds and files (in a dry run: would). Returns the new
 * approvals. A message already handled in an earlier run with the same dry-run setting is skipped.
 */
export function actOnInbox(
  store: AgentStore,
  run: SupportRun,
  dryRun: boolean,
  now = new Date(),
): Approval[] {
  const agent = 'customer-support';
  const key = (t: Triage) => `message ${t.message.id}`;
  const waiting = store
    .approvals()
    .filter((a) => a.agent === agent)
    .map((a) => a.details ?? '');
  const logged = store
    .changes()
    .filter((c) => c.agent === agent && c.dryRun === dryRun)
    .map((c) => c.what);
  const added: Approval[] = [];
  const queue = (t: Triage, item: Pick<Approval, 'level' | 'summary'>, details: string) => {
    if (waiting.some((d) => d.includes(`(${key(t)})`))) return;
    added.push(
      store.queueApproval(
        { agent, owner: 'Matt', ...item, details: `${details} (${key(t)})` },
        now,
      ),
    );
  };
  const log = (t: Triage, what: string, approvedBy: string) => {
    const full = `${what} (${key(t)})`;
    if (logged.includes(full)) return;
    store.logChange({ agent, what: full, approvedBy, dryRun }, now);
  };
  const would = (s: string) => (dryRun ? `Would ${s}` : s[0]!.toUpperCase() + s.slice(1));
  for (const t of run.triaged) {
    const from = t.message.from;
    const subject = oneLine(t.message.subject, 80);
    const excerpt = `"${oneLine(t.message.body)}" from ${from}, ${t.message.receivedAt}.`;
    const p = t.plan;
    if (p.kind === 'handoff')
      queue(
        t,
        {
          level: 'human decides',
          summary: `Support message for a person: ${HANDOFF_WORDS[p.why]}`,
        },
        `${excerpt} The agent didn't reply or act.${p.why === 'from-a-kid' ? ' A kid seems to have written: a person decides how to reach the parent.' : ''}`,
      );
    else if (p.kind === 'data-request')
      queue(
        t,
        { level: 'human decides', summary: `Data request from a parent (compliance): ${subject}` },
        `${excerpt} Acknowledged with the approved answer; a person confirms who they are and handles it.`,
      );
    else if (p.kind === 'refund' && !p.underLimit)
      queue(
        t,
        {
          level: 'owner approves',
          summary: `Refund ${p.amountUsd === null ? '(amount not given)' : usd(p.amountUsd)} over the ${usd(run.refundLimitUsd)} limit`,
        },
        `${excerpt} Check the charge in Stripe; the parent was told a person will reply.`,
      );
    else if (p.kind === 'needs-answer')
      queue(
        t,
        {
          level: 'owner approves',
          summary: `Support question with no approved answer: ${subject}`,
        },
        `${excerpt} Nothing was sent. Reply, and add the answer to agents/customer-support/answers.json if it will come up again.`,
      );
    if (p.kind === 'refund' && p.underLimit)
      log(
        t,
        would(`refund ${usd(p.amountUsd!)} to ${from}`),
        `runs on its own (AGENTS.md: refunds up to the limit, ${usd(run.refundLimitUsd)})`,
      );
    if (t.reply)
      log(
        t,
        would(`email ${from} the "${answerId(p)}" answer (re: ${subject})`),
        'runs on its own (AGENTS.md: answers questions)',
      );
    if (p.kind === 'bug' || (p.kind === 'refund' && p.bug))
      log(
        t,
        would(`file a bug task for engineering from ${from}'s report`),
        'runs on its own (AGENTS.md: files bugs as tasks)',
      );
  }
  return added;
}

/** Which approved answer a plan's reply is. */
function answerId(p: Plan): string {
  if (p.kind === 'answer' || p.kind === 'bug') return p.answer.id;
  if (p.kind === 'refund') return p.underLimit ? 'refund-done' : 'refund-waiting';
  return p.kind;
}

/** Matt's refund limit (`SPARKPLAY_SUPPORT_REFUND_LIMIT_USD`); $0 by Matt's choice: every refund waits for him. */
export function refundLimitUsd(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.SPARKPLAY_SUPPORT_REFUND_LIMIT_USD ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
