/**
 * The company's business agents for the admin area (AGENTS.md): their folders in `agents/`, and
 * the shared store with their outputs, the approval queue and the change log (`agents/out/`, or
 * `SPARKPLAY_AGENTS_OUT`). Internal only: the admin pages are for the owners.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AgentStore,
  briefFacts,
  briefMarkdown,
  loadAgents,
  weeklyBriefMarkdown,
  weeklyFacts,
  type Agent,
  type Approval,
  type Change,
  type MakerCredits,
  type OpenPr,
  type SpendSource,
} from '@sparkplay/agents';
import { APP_DIR } from '@/db/client';

export const REPO_DIR = join(APP_DIR, '..', '..');
export const AGENTS_DIR = join(REPO_DIR, 'agents');

export function agentStore(env: Record<string, string | undefined> = process.env): AgentStore {
  return new AgentStore(env.SPARKPLAY_AGENTS_OUT ?? join(AGENTS_DIR, 'out'));
}

export interface AgentsOverview {
  agents: Agent[];
  pending: Approval[];
  decided: Approval[];
  /** Newest first. */
  changes: Change[];
  brief?: { file: string; markdown: string };
}

/** The chief of staff's newest brief in the store. */
export function latestBrief(store: AgentStore): AgentsOverview['brief'] {
  const dir = join(store.dir, 'chief-of-staff');
  if (!existsSync(dir)) return undefined;
  const file = readdirSync(dir)
    .filter((f) => /^brief-\d{4}-\d{2}-\d{2}\.md$/.test(f))
    .sort()
    .at(-1);
  return file ? { file, markdown: readFileSync(join(dir, file), 'utf8') } : undefined;
}

export function agentsOverview(store = agentStore(), dir = AGENTS_DIR): AgentsOverview {
  const all = store.approvals();
  const brief = latestBrief(store);
  return {
    agents: loadAgents(dir),
    pending: all.filter((a) => a.status === 'pending'),
    decided: all
      .filter((a) => a.status !== 'pending')
      .reverse()
      .slice(0, 10),
    changes: store.changes().reverse().slice(0, 25),
    ...(brief && { brief }),
  };
}

/**
 * Makes this week's brief now (a dry run: written to the store, sent to no one): the short brief in
 * the roadmap's format, and the full lists next to it. `openPrs` reads GitHub unless given;
 * `app` is the app's model spend and 3D maker credits this month (`@/spend/spend`).
 */
export function makeBrief(
  store = agentStore(),
  repo = REPO_DIR,
  now = new Date(),
  openPrs?: () => OpenPr[] | undefined,
  app?: { appSpend: Partial<Record<SpendSource, number>>; appCredits: MakerCredits },
): string {
  const facts = briefFacts({ repo, store, agents: loadAgents(join(repo, 'agents')), now });
  const file = `brief-${facts.date}.md`;
  const weekly = weeklyFacts({
    repo,
    facts,
    ...(openPrs && { openPrs }),
    ...app,
  });
  store.writeOutput('chief-of-staff', file, weeklyBriefMarkdown(weekly, true));
  store.writeOutput('chief-of-staff', `brief-${facts.date}-details.md`, briefMarkdown(facts, true));
  store.logChange({
    agent: 'chief-of-staff',
    what: 'Made the weekly brief from the admin page (not sent)',
    approvedBy: 'runs on its own',
    dryRun: true,
  });
  return file;
}
