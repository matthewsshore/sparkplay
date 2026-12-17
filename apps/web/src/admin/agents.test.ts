import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AgentStore } from '@sparkplay/agents';
import { agentStore, agentsOverview, makeBrief } from './agents';

const temp = () => new AgentStore(mkdtempSync(join(tmpdir(), 'agents-out-')));

describe('company agents in the admin area', () => {
  it('shows the agents, the approval queue, the brief and the change log', () => {
    const store = temp();
    const empty = agentsOverview(store);
    expect(empty.agents.map((a) => a.name)).toContain('chief-of-staff');
    expect(empty.brief).toBeUndefined();
    expect(empty.pending).toEqual([]);

    store.queueApproval({
      agent: 'social',
      owner: 'Matt',
      level: 'owner approves',
      summary: 'First post',
    });
    const second = store.queueApproval({
      agent: 'social',
      owner: 'Matt',
      level: 'owner approves',
      summary: 'Second post',
    });
    store.decide(second.id, 'declined', 'admin@example.test');
    const file = makeBrief(store, undefined, new Date('2026-11-23T12:00:00Z'), () => []);
    expect(file).toBe('brief-2026-11-23.md');

    const o = agentsOverview(store);
    expect(o.pending.map((a) => a.summary)).toEqual(['First post']);
    expect(o.decided).toMatchObject([
      { summary: 'Second post', status: 'declined', decidedBy: 'admin@example.test' },
    ]);
    expect(o.brief?.markdown).toContain('# Weekly brief, 2026-11-23');
    expect(o.brief?.markdown).toContain('Matt: First post');
    expect(o.changes[0]).toMatchObject({ agent: 'chief-of-staff', dryRun: true });
  });

  it('keeps the store where SPARKPLAY_AGENTS_OUT says', () => {
    expect(agentStore({ SPARKPLAY_AGENTS_OUT: '/tmp/x' }).dir).toBe('/tmp/x');
    expect(agentStore({}).dir).toMatch(/agents[\\/]out$/);
  });
});
