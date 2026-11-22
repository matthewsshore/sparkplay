import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadAgent, loadAgents } from './agent.js';
import { briefFacts, briefMarkdown, mergedSince, short } from './chief-of-staff.js';
import { AgentStore } from './store.js';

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
      'finance-analyst',
      'marketing-analyst',
      'social',
    ]);
    for (const agent of agents) {
      const entry = agentsMdEntry(agent.name);
      expect(agent.config.level, agent.name).toBe(entry.level);
      expect(agent.config.starts, agent.name).toBe(entry.starts);
      if (entry.owner) expect(agent.config.owner, agent.name).toBe(entry.owner);
      // Read-only by default: only the store, the queue and approved posting may write.
      for (const tool of agent.config.tools.filter((t) => t.access === 'write'))
        expect(tool.name, agent.name).toMatch(/brief|approval queue|Meta connector|email or Slack/);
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
