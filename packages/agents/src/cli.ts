/**
 * `pnpm agent list` and `pnpm agent <name> --dry-run`: runs a business agent (AGENTS.md) in dry
 * run, writing what it would do to `agents/out/` (or `SPARKPLAY_AGENTS_OUT`) and taking no
 * action outside. Real runs wait until the owners decide where agents run and give their tools.
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { loadAgents } from './agent.js';
import { briefFacts, briefMarkdown } from './chief-of-staff.js';
import { weeklyBriefMarkdown, weeklyFacts, wordCount } from './weekly-brief.js';
import { devDbDir, withDevDbCopy } from './dev-db.js';
import { AgentStore } from './store.js';
import { monthOf, readAppCredits, readAppSpend } from './spend.js';
import { queueCases, readFlagged, reviewMarkdown, reviewQueue } from './trust-and-safety.js';

const repo = join(import.meta.dirname, '..', '..', '..');
const { values, positionals } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { 'dry-run': { type: 'boolean', default: false } },
  allowPositionals: true,
});
const agents = loadAgents(join(repo, 'agents'));
const store = new AgentStore(process.env.SPARKPLAY_AGENTS_OUT ?? join(repo, 'agents', 'out'));
const name = positionals[0];

if (!name || name === 'list') {
  for (const a of agents)
    console.log(
      `${a.name.padEnd(18)} ${a.config.level.padEnd(16)} owner ${a.config.owner.padEnd(5)} ${a.schedule.words}${a.waiting.length ? `  (waiting: ${a.waiting.map((t) => t.name).join(', ')})` : ''}`,
    );
  process.exit(0);
}
const agent = agents.find((a) => a.name === name);
if (!agent) {
  console.error(`No agent "${name}". Try: pnpm agent list`);
  process.exit(2);
}
if (!values['dry-run']) {
  console.error(
    `Real runs aren't set up yet (where agents run is an open decision for Matt and Tyler). Try: pnpm agent ${name} --dry-run`,
  );
  process.exit(2);
}

switch (agent.name) {
  case 'chief-of-staff': {
    const facts = briefFacts({ repo, store, agents });
    // The app's model spend this month, from a copy of its database (none: benchmarks only).
    const app = await withDevDbCopy(repo, devDbDir(repo), async (query) => ({
      appSpend: await readAppSpend(query, monthOf(facts.date)),
      // A database from before credits were logged has no table for them.
      appCredits: await readAppCredits(query, monthOf(facts.date)).catch(() => undefined),
    })).catch((error: unknown) => {
      console.error(`Couldn't read the app's spend: ${(error as Error).message}`);
      return undefined;
    });
    const brief = weeklyBriefMarkdown(weeklyFacts({ repo, facts, ...app }), true);
    const path = store.writeOutput(agent.name, `brief-${facts.date}.md`, brief);
    const details = store.writeOutput(
      agent.name,
      `brief-${facts.date}-details.md`,
      briefMarkdown(facts, true),
    );
    store.logChange({
      agent: agent.name,
      what: 'Would email the weekly brief to Matt and Tyler',
      approvedBy: 'runs on its own',
      dryRun: true,
    });
    console.log(
      `Wrote ${path} (${wordCount(brief)} words) and the full lists in ${details} (dry run: nothing was sent).`,
    );
    break;
  }
  case 'trust-and-safety': {
    const dbDir = devDbDir(repo);
    const items = await withDevDbCopy(repo, dbDir, readFlagged);
    const queue = reviewQueue(items ?? []);
    const source = items
      ? `a copy of the dev database (${dbDir})`
      : `no database yet (${dbDir} doesn't exist; run the web app first)`;
    const path = store.writeOutput(
      agent.name,
      `review-${queue.date}.md`,
      reviewMarkdown(queue, true, source),
    );
    const cases = queueCases(store, queue, true);
    console.log(
      `Wrote ${path}: ${queue.total} unreviewed, ${queue.urgent.length} flag(s), ${queue.patterns.length} pattern(s); ${cases.length} new case(s) in the approval queue for the reviewer (dry run: nothing was changed, no one was contacted).`,
    );
    break;
  }
  default:
    console.log(
      `${agent.name} can't run yet. Waiting for: ${agent.waiting.map((t) => `${t.name} (${t.waitingFor})`).join('; ') || 'its dry-run steps to be written'}.`,
    );
}
