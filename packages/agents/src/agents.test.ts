import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadAgent, loadAgents } from './agent.js';
import { briefFacts, briefMarkdown, mergedSince, short } from './chief-of-staff.js';
import { AgentStore } from './store.js';
import {
  BRIEF_WORD_LIMIT,
  githubSlug,
  historyRows,
  openGates,
  packagesMerged,
  scoreboard,
  weeklyBriefMarkdown,
  weeklyFacts,
  wordCount,
  type WeeklyFacts,
} from './weekly-brief.js';

const repo = join(import.meta.dirname, '..', '..', '..');
const agentsDir = join(repo, 'agents');

/** An agent's entry in AGENTS.md: its heading, then its "Owner", "Starts" and "Level". */
function agentsMdEntry(name: string): { level: string; starts: string; owner?: string } {
  const text = readFileSync(join(repo, 'AGENTS.md'), 'utf8');
  const title = name.replace(/-/g, ' ');
  const lines = text.split('\n');
  const at = lines.findIndex((l) => new RegExp(`^#{3,4} ${title}\\b`, 'i').test(l));
  expect(at, `AGENTS.md has an entry for ${name}`).toBeGreaterThan(-1);
  const entry = lines.slice(at, at + 4).join(' ');
  return {
    level: /\*\*Level:\*\* ([a-z ]+)\./.exec(entry)![1]!,
    starts: /\*\*Starts:\*\* ([a-z ]+)\./.exec(entry)![1]!,
    ...(/owner: (\w+)\)/.exec(lines[at]!) && { owner: /owner: (\w+)\)/.exec(lines[at]!)![1] }),
  };
}

describe('agent folders', () => {
  it('every agent folder is complete, and matches its AGENTS.md entry', () => {
    const agents = loadAgents(agentsDir);
    expect(agents.map((a) => a.name)).toEqual([
      'chief-of-staff',
      'customer-support',
      'finance-analyst',
      'marketing-analyst',
      'social',
      'trust-and-safety',
    ]);
    for (const agent of agents) {
      const entry = agentsMdEntry(agent.name);
      expect(agent.config.level, agent.name).toBe(entry.level);
      expect(agent.config.starts, agent.name).toBe(entry.starts);
      if (entry.owner) expect(agent.config.owner, agent.name).toBe(entry.owner);
      // Read-only by default: only the store, the queue, approved posting and support's replies,
      // refunds and bug tasks may write.
      for (const tool of agent.config.tools.filter((t) => t.access === 'write'))
        expect(tool.name, agent.name).toMatch(
          /brief|approval queue|Meta connector|email or Slack|content removal|replies to parents|refunds|bug tasks/,
        );
    }
  });

  it('refuses a broken folder', () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'agents-')), 'tester');
    mkdirSync(dir);
    expect(() => loadAgent(dir)).toThrow(/prompt.md is missing/);
    writeFileSync(join(dir, 'prompt.md'), 'x'.repeat(300));
    writeFileSync(join(dir, 'schedule'), '17 13 * * 1  # Mondays');
    writeFileSync(
      join(dir, 'tools.json'),
      JSON.stringify({
        agent: 'tester',
        owner: 'Matt',
        level: 'runs on its own',
        starts: 'now',
        tools: [{ name: 'Stripe', access: 'read', scope: 'revenue', status: 'waiting' }],
      }),
    );
    expect(() => loadAgent(dir)).toThrow(/says what it is waiting for/);
    writeFileSync(join(dir, 'schedule'), 'every monday');
    expect(() => loadAgent(dir)).toThrow();
  });
});

describe('the agent store', () => {
  it('queues approvals that only a person decides, and logs changes (dry runs marked)', () => {
    const store = new AgentStore(mkdtempSync(join(tmpdir(), 'store-')));
    const a = store.queueApproval({
      agent: 'social',
      owner: 'Matt',
      level: 'owner approves',
      summary: 'Post: kids made 100 games this week',
    });
    expect(store.approvals('pending')).toEqual([a]);
    expect(store.decide(a.id, 'approved', 'matt@example.test').decidedBy).toBe('matt@example.test');
    expect(store.approvals('pending')).toEqual([]);
    expect(() => store.decide(a.id, 'declined')).toThrow(/already approved/);
    store.logChange({
      agent: 'social',
      what: 'Would post to Instagram',
      approvedBy: a.id,
      dryRun: true,
    });
    expect(store.changes()).toMatchObject([{ agent: 'social', dryRun: true }]);
  });
});

describe("the chief of staff's brief", () => {
  it('lists merged pull requests from git', () => {
    const dir = mkdtempSync(join(tmpdir(), 'git-'));
    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.test', ...args], {
        cwd: dir,
      });
    git('init', '-q', '-b', 'main');
    git('commit', '-q', '--allow-empty', '-m', 'start');
    git('checkout', '-q', '-b', 'feature');
    git('commit', '-q', '--allow-empty', '-m', 'work');
    git('checkout', '-q', 'main');
    git(
      'merge',
      '-q',
      '--no-ff',
      'feature',
      '-m',
      'Merge pull request #7 from me/feature\n\nPicture cards',
    );
    expect(mergedSince(dir, '2000-01-01')).toEqual([{ number: 7, title: 'Picture cards' }]);
  });

  it('is made from the repo: decisions, approvals, numbers, next up and agents waiting', () => {
    const store = new AgentStore(mkdtempSync(join(tmpdir(), 'store-')));
    store.queueApproval({
      agent: 'social',
      owner: 'Matt',
      level: 'owner approves',
      summary: 'First post',
    });
    const facts = briefFacts({ repo, store, agents: loadAgents(agentsDir) });
    expect(facts.decisions.some((d) => /Where business agents run/.test(d))).toBe(true);
    expect(facts.next.length).toBeGreaterThan(0);
    expect(facts.waiting.map((w) => w.agent)).toContain('finance-analyst');
    expect(facts.benchmark?.total).toBeGreaterThan(0);
    const brief = briefMarkdown(facts, true);
    expect(brief).toContain('Dry run');
    expect(brief).toContain('## Decisions needed');
    expect(brief).toContain('Matt: First post (social, owner approves)');
    expect(brief).toContain('not connected yet');
  });

  it('shortens task lines into readable items', () => {
    expect(
      short('**Needs API credit:** one live run from start to finish; Pixel on a smaller model.'),
    ).toBe('Needs API credit: one live run from start to finish; Pixel on a smaller model');
    expect(short('2D path with generated sprites (image model; provider needs approval).')).toBe(
      '2D path with generated sprites',
    );
    expect(short('Re-run `pnpm bench` on all 15 once there is credit. Target: 90%.')).toBe(
      'Re-run pnpm bench on all 15 once there is credit',
    );
  });
});

describe('the weekly brief in the roadmap format', () => {
  const roadmap = [
    '## 3. Gates (where work waits for a person)',
    '',
    '| Gate | Decision | Who | Blocks |',
    '| ---- | -------- | --- | ------ |',
    '| G0   | Done 2026-12-16: plan approved | Matt | everything |',
    '| G1   | Done 2026-12-17: credit topped up, $150 a month | Matt | A10 |',
    '| G2   | Run the kid test | Matt | Phase A follow-ups |',
    '',
    '## 5. Scoreboard (in every weekly brief)',
    '',
    '| Number | Today | Target | Measured by |',
    '| ------ | ----- | ------ | ----------- |',
    '| Launches passing QA with the full idea | 67% (10/15) | 95% | bench |',
    '| Looks | 4.0 | 7.0 | bench |',
    '| Cost per launched game | about $2 | under $0.60 | bench |',
    '| Safety cases | 50/50 | 50/50 | pixel:safety |',
    '',
  ].join('\n');
  const history = [
    '# Benchmark history',
    '',
    '| Date | Commit | Run | Ideas | Passed | First try | False failures | Mean looks | Cost | Notes |',
    '| ---- | ------ | --- | ----- | ------ | --------- | -------------- | ---------- | ---- | ----- |',
    '| 2026-12-08 | c016c11 | looks | 15 | 10 (67%) | 7 | 2 | 5.1 | $18.73 | baseline |',
    '| 2026-12-14 | 08f681b | looks | 15 | 14 (93%) | 12 | 1 | 5.4 | $14.00 | |',
  ].join('\n');

  it('reads the gates still open, the scoreboard and the benchmark history', () => {
    expect(openGates(roadmap)).toEqual([{ id: 'G2', decision: 'Run the kid test', who: 'Matt' }]);
    const rows = historyRows(history);
    expect(rows.map((r) => [r.date, r.passed, r.costUsd])).toEqual([
      ['2026-12-08', 10, 18.73],
      ['2026-12-14', 14, 14],
    ]);
    // The numbers the latest benchmark measures replace the roadmap's hand-written ones.
    expect(scoreboard(roadmap, rows.at(-1))).toEqual([
      { number: 'Launches passing QA with the full idea', today: '93% (14/15)', target: '95%' },
      { number: 'Looks', today: '5.4', target: '7.0' },
      { number: 'Cost per launched game', today: '$1.00', target: 'under $0.60' },
      { number: 'Safety cases', today: '50/50', target: '50/50' },
    ]);
  });

  it('names the roadmap packages merged, and finds the GitHub repo', () => {
    expect(
      packagesMerged([
        { number: 3, title: 'Rescue numbers (roadmap B5)' },
        { number: 2, title: 'Art alongside coding (C2)' },
        { number: 1, title: 'Day-of checklist' },
        { number: 4, title: 'Knockback (A4)' },
      ]),
    ).toEqual(['A4', 'B5', 'C2']);
    expect(githubSlug(repo) ?? 'matthewsshore/sparkplay').toMatch(/^[\w.-]+\/[\w.-]+$/);
  });

  const big: WeeklyFacts = {
    date: '2026-12-21',
    since: '2026-12-14',
    merged: Array.from({ length: 40 }, (_, i) => ({
      number: 100 + i,
      title: `A rather long pull request title that says what changed in detail (A${i})`,
    })),
    scoreboard: scoreboard(roadmap + '\n', historyRows(history).at(-1)),
    spent: { benchmarksUsd: 14, runs: 1, budgetPerMonthUsd: 150 },
    gates: Array.from({ length: 10 }, (_, i) => ({
      id: `G${i}`,
      decision: 'A decision that needs a few words to say properly',
      who: 'Matt and Tyler',
    })),
    approvals: Array.from({ length: 12 }, (_, i) => ({
      id: `a${i}`,
      agent: 'social',
      owner: 'Matt' as const,
      level: 'owner approves' as const,
      summary: `Post number ${i} about the games kids made`,
      status: 'pending' as const,
      createdAt: '2026-12-15T00:00:00Z',
    })),
    openPrs: Array.from({ length: 20 }, (_, i) => ({
      number: 200 + i,
      title: 'Another open pull request with a long title',
      draft: i % 2 === 0,
    })),
    next: ['First task', 'Second task', 'Third task'],
  };

  it(`stays under ${BRIEF_WORD_LIMIT} words however long the week was, keeping what waits on an owner`, () => {
    const brief = weeklyBriefMarkdown(big, true);
    expect(wordCount(brief)).toBeLessThan(BRIEF_WORD_LIMIT);
    expect(brief).toContain('## Merged since 2026-12-14 (40)');
    expect(brief).toContain('- Roadmap packages: A0, A1, A2');
    expect(brief).toContain('## Waiting on an owner (22)');
    expect(brief).toContain('- Matt: Post number 0 about the games kids made (social)');
    expect(brief).toMatch(/- and \d+ more/);
    expect(brief).toContain('- Looks: 5.4; target 7.0');
    expect(brief).toContain('- Benchmarks this week: $14.00 in 1 run (budget $150 a month).');
    expect(brief).toContain('## Open pull requests (20)');
  });

  it('shows short lists whole, and says when GitHub could not be read', () => {
    const noGithub: WeeklyFacts = { ...big };
    delete noGithub.openPrs;
    const brief = weeklyBriefMarkdown(
      { ...noGithub, merged: big.merged.slice(0, 2), approvals: [], gates: big.gates.slice(0, 1) },
      false,
    );
    expect(brief).toContain('_From the chief of staff._');
    expect(brief).toContain('- #100 A rather long pull request title');
    expect(brief).toContain('- G0, Matt and Tyler: A decision');
    expect(brief).not.toContain('more');
    expect(brief).toContain("- Couldn't read GitHub.");
  });

  it('is made from the real roadmap, history, approval queue and open pull requests', () => {
    const store = new AgentStore(mkdtempSync(join(tmpdir(), 'store-')));
    store.queueApproval({
      agent: 'social',
      owner: 'Matt',
      level: 'owner approves',
      summary: 'First post',
    });
    const facts = briefFacts({ repo, store, agents: loadAgents(agentsDir) });
    const weekly = weeklyFacts({
      repo,
      facts,
      openPrs: () => [{ number: 9, title: 'Chief of staff brief (G-2)', draft: false }],
    });
    expect(weekly.scoreboard.length).toBeGreaterThanOrEqual(10);
    expect(weekly.gates.map((g) => g.id)).not.toContain('G0');
    expect(weekly.spent.budgetPerMonthUsd).toBeGreaterThan(0);
    // No database given: the month counts benchmarks only, and says so.
    expect(weekly.spent.month?.appRead).toBe(false);
    const brief = weeklyBriefMarkdown(weekly, true);
    expect(wordCount(brief)).toBeLessThan(BRIEF_WORD_LIMIT);
    for (const heading of [
      'Merged since',
      'Scoreboard',
      'Money spent',
      'Waiting on an owner',
      'Open pull requests (1)',
      'Next',
    ])
      expect(brief).toContain(`## ${heading}`);
    expect(brief).toContain('Dry run');
    expect(brief).toContain('- Matt: First post (social)');
    expect(brief).toContain('- #9 Chief of staff brief (G-2)');
    expect(brief).toContain("- App spend not counted: couldn't read the app's database here.");
    expect(brief).not.toContain('not tracked yet');
  });

  it("puts the month's app spend in the brief, with a warning at 80% of the budget", () => {
    const store = new AgentStore(mkdtempSync(join(tmpdir(), 'store-')));
    const facts = briefFacts({ repo, store, agents: loadAgents(agentsDir) });
    const weekly = weeklyFacts({
      repo,
      facts,
      openPrs: () => [],
      env: { SPARKPLAY_MONTHLY_BUDGET_USD: '100' },
      appSpend: { builds: 70, pixel: 5, pictures: 6 },
      appCredits: { tripo: 95 },
    });
    const brief = weeklyBriefMarkdown(weekly, true);
    expect(weekly.spent.month?.budgetUsd).toBe(100);
    expect(weekly.spent.month?.warning).toBe(true);
    expect(brief).toMatch(
      /- \d{4}-\d{2}: \$\d+\.\d{2} of the \$100\.00 budget \(\d+%\): builds \$70\.00/,
    );
    expect(brief).toContain('**Warning: ');
    expect(brief).toMatch(/- 3D makers: .*Tripo 95 credits/);
    expect(wordCount(brief)).toBeLessThan(BRIEF_WORD_LIMIT);
  });
});
