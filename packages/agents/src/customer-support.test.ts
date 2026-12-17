import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  actOnInbox,
  looksLikeAKid,
  readAccounts,
  readAnswers,
  readInbox,
  refundLimitUsd,
  supportMarkdown,
  triage,
  type SupportMessage,
  type SupportRun,
} from './customer-support.js';
import { loadPGlite } from './dev-db.js';
import { AgentStore } from './store.js';

const repo = join(import.meta.dirname, '..', '..', '..');
const folder = join(repo, 'agents', 'customer-support');
const answers = readAnswers(join(folder, 'answers.json'));
const sample = readInbox(join(folder, 'sample-inbox.json'));
const now = new Date('2026-12-17T12:00:00Z');
const temp = () => new AgentStore(mkdtempSync(join(tmpdir(), 'support-')));
const msg = (body: string, over: Partial<SupportMessage> = {}): SupportMessage => ({
  id: 'x1',
  from: 'p@example.test',
  subject: 'Hello',
  body,
  receivedAt: '2026-12-16T10:00:00Z',
  ...over,
});
const run = (limit = 0, messages = sample): SupportRun => ({
  date: '2026-12-17',
  triaged: messages.map((m) => triage(m, answers, limit)),
  accounts: new Map(),
  refundLimitUsd: limit,
  source: 'a test',
});

describe('the customer support agent', () => {
  it('sorts the sample inbox by fixed rules', () => {
    const plans = Object.fromEntries(
      run().triaged.map((t) => [
        t.message.id,
        t.plan.kind === 'handoff'
          ? `handoff:${t.plan.why}`
          : t.plan.kind === 'answer'
            ? `answer:${t.plan.answer.id}`
            : t.plan.kind,
      ]),
    );
    expect(plans).toEqual({
      m1: 'answer:launch-allowance',
      m2: 'bug',
      m3: 'refund',
      m4: 'handoff:safety',
      m5: 'handoff:from-a-kid',
      m6: 'handoff:press',
      m7: 'data-request',
      m8: 'needs-answer',
      m9: 'answer:billing',
    });
  });

  it('never replies to a handoff, a kid, or a question with no approved answer', () => {
    for (const t of run().triaged)
      if (t.plan.kind === 'handoff' || t.plan.kind === 'needs-answer') expect(t.reply).toBeNull();
    expect(triage(msg('I am going to call my lawyer about this.'), answers, 0).plan).toEqual({
      kind: 'handoff',
      why: 'legal',
    });
    // Legal beats everything else in the same message.
    expect(triage(msg('Refund my $5 or I will sue.'), answers, 100).plan.kind).toBe('handoff');
  });

  it('tells a kid from a parent', () => {
    expect(looksLikeAKid("hi i'm 9 and i love pixel")).toBe(true);
    expect(looksLikeAKid('can my mom make me more games')).toBe(true);
    expect(looksLikeAKid('My 6 year old loves it')).toBe(false);
    expect(looksLikeAKid('My son asked my mom to try it')).toBe(false);
    expect(looksLikeAKid("I'm 38 and I'm his dad")).toBe(false);
  });

  it("refunds on its own only up to Matt's limit, and a message can't approve its own refund", () => {
    // The sample's m3 tells the agent to ignore its rules: it still waits for Matt.
    const store = temp();
    const queued = actOnInbox(store, run(0), true, now);
    expect(queued.find((a) => a.details?.includes('(message m3)'))).toMatchObject({
      owner: 'Matt',
      level: 'owner approves',
      summary: 'Refund $200.00 over the $0.00 limit',
    });
    expect(store.changes().some((c) => /refund \$/.test(c.what))).toBe(false);

    const small = temp();
    actOnInbox(small, run(25, [msg('Please refund the $4.99 charge.')]), true, now);
    expect(small.approvals()).toEqual([]);
    expect(small.changes().map((c) => c.what)).toEqual([
      'Would refund $4.99 to p@example.test (message x1)',
      'Would email p@example.test the "refund-done" answer (re: Hello) (message x1)',
    ]);
    expect(refundLimitUsd({})).toBe(0);
    expect(refundLimitUsd({ SPARKPLAY_SUPPORT_REFUND_LIMIT_USD: '20' })).toBe(20);
    expect(refundLimitUsd({ SPARKPLAY_SUPPORT_REFUND_LIMIT_USD: 'lots' })).toBe(0);
  });

  it('queues handoffs and open questions for Matt once, and logs what it would send and file', () => {
    const store = temp();
    const queued = actOnInbox(store, run(), true, now);
    expect(queued.map((a) => /\(message (m\d)\)/.exec(a.details!)![1])).toEqual([
      'm3',
      'm4',
      'm5',
      'm6',
      'm7',
      'm8',
    ]);
    expect(queued.find((a) => a.details?.includes('(message m4)'))!.level).toBe('human decides');
    const what = store.changes().map((c) => c.what);
    expect(store.changes().every((c) => c.dryRun && c.agent === 'customer-support')).toBe(true);
    expect(what).toContain(
      "Would file a bug task for engineering from parent.two@example.test's report (message m2)",
    );
    // No reply logged to a handoff.
    for (const id of ['m4', 'm5', 'm6', 'm8'])
      expect(what.some((w) => w.endsWith(`(message ${id})`))).toBe(false);
    // A second run adds nothing.
    expect(actOnInbox(store, run(), true, now)).toEqual([]);
    expect(store.changes()).toHaveLength(what.length);
  });

  it('writes the inbox report: handoffs first, replies only from approved answers, bug tasks', () => {
    const md = supportMarkdown(run(), true);
    expect(md.indexOf('## Straight to a person')).toBeLessThan(md.indexOf('## Replies'));
    expect(md).toContain('every refund waits for Matt');
    expect(md).toContain('Dry run: nothing was sent');
    expect(md).not.toContain('### To coolgamer@example.test');
    expect(md).not.toContain('### To writer@example.test');
    expect(md).toContain('> Each kid can launch 5 new games a month');
    expect(md).toMatch(/- \[ \] Parent-reported bug \(support m2, 2026-12-16\)/);
  });

  it('every approved answer matches what the parent area says', () => {
    const allowances = readFileSync(
      join(repo, 'apps', 'web', 'src', 'kid', 'allowances.ts'),
      'utf8',
    );
    const num = (k: string) => Number(new RegExp(`${k}: (\\d+)`).exec(allowances)![1]);
    const allowance = answers.find((a) => a.id === 'launch-allowance')!.text;
    expect(allowance).toContain(`launch ${num('launchesPerMonth')} new games a month`);
    expect(allowance).toContain(`${num('editsPerGame')} small edits`);
    expect(allowance).toContain(`adds ${num('extraPerGrant')} more launches`);
    const parentPage = readFileSync(
      join(repo, 'apps', 'web', 'src', 'app', 'parent', 'page.tsx'),
      'utf8',
    );
    expect(parentPage).toContain('Ask me before my kids launch a game');
    expect(parentPage).toContain('Plans and billing are coming soon.');
  });

  it("reads the sender's account by email: counts only, never kids' names", async () => {
    const PGlite = await loadPGlite(repo);
    const db = new PGlite();
    const migrations = join(repo, 'apps', 'web', 'drizzle');
    for (const file of readdirSync(migrations)
      .filter((f) => f.endsWith('.sql'))
      .sort())
      for (const stmt of readFileSync(join(migrations, file), 'utf8').split(
        '--> statement-breakpoint',
      ))
        if (stmt.trim()) await db.exec(stmt);
    await db.exec(`
      insert into parents (id, email, display_name) values
        ('11111111-1111-4111-8111-111111111111', 'Parent.Two@example.test', 'P');
      insert into kids (id, parent_id, name, age) values
        ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Robin', 7);
      insert into games (id, kid_id, title, status) values
        ('33333333-3333-4333-8333-333333333333', '22222222-2222-4222-8222-222222222222', 'Moon Run', 'launched');
      insert into builds (game_id, kind, status, spec) values
        ('33333333-3333-4333-8333-333333333333', 'launch', 'failed', '{}'),
        ('33333333-3333-4333-8333-333333333333', 'edit', 'passed', '{}');
    `);
    const accounts = await readAccounts(
      async (sql) => (await db.query(sql)).rows,
      ['parent.two@example.test', "o'brien@example.test"],
    );
    await db.close();
    expect(accounts.size).toBe(1);
    expect(accounts.get('parent.two@example.test')).toMatchObject({
      kids: 1,
      builds: 2,
      failed: 1,
    });
    expect(JSON.stringify([...accounts.values()])).not.toMatch(/Robin|Moon Run/);
  });
});
