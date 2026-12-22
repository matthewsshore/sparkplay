/**
 * `pnpm bench:made [--limit 5] [--only id,id] [--max-credits 150] [--max-openai-usd 3]
 * [--max-claude-usd 2] [--fake]`
 *
 * The made benchmark (roadmap D5): kid ideas with nothing in the library
 * (`benchmark/made/ideas.json`) through the real pictures (OpenAI), the real piece check (Claude,
 * or OpenAI without a Claude key, as in the app) and Ludo, spread across the four looks. Writes
 * `benchmark/MADE.md` and `benchmark/made/<date>/` (pictures, frames, results.json; the made
 * models in `library/`, which git ignores). It costs money: the first five ideas take 150 Ludo
 * credits and about $1. A call that could go over a cap isn't made.
 *
 * `--fake` runs it all with free stand-ins into `games/generated/.bench-made/` and calls nobody.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ludoBalance, openaiAnswers } from './lib/bench-made.ts';

const root = join(import.meta.dirname, '..');
const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    limit: { type: 'string' },
    only: { type: 'string' },
    'max-credits': { type: 'string' },
    'max-openai-usd': { type: 'string' },
    'max-claude-usd': { type: 'string' },
    fake: { type: 'boolean', default: false },
  },
  strict: true,
});

/** The packages' few exports used here (root scripts can't see their types). */
interface Idea {
  id: string;
}
interface Spent {
  credits: number;
  openaiUsd: number;
  claudeUsd: number;
}
type Caps = Spent & { totalUsd?: number };
interface Run {
  stopped?: string;
  spent: Spent;
  ideas: { pieces: { end: string }[] }[];
}
const agent = (await import(join(root, 'packages/coder-agent/dist/index.js'))) as {
  loadMadeIdeas(): Idea[];
  madeBenchPlan(ideas: readonly Idea[]): { pieces: number; credits: number };
  parseMadeBenchOptions(options: typeof values, totalUsd?: number): { limit: number; caps: Caps };
  runMadeBench(options: {
    ideas: readonly Idea[];
    steps: object;
    caps: Caps;
    outRoot: string;
    workDir: string;
    fake?: boolean;
    ludoBalance?: () => Promise<number | undefined>;
    log?: (line: string) => void;
  }): Promise<{ run: Run; dir: string }>;
  fakeBenchSteps(check: unknown): object;
  makeLudoModel: unknown;
};
const { checkPiecePicture } = (await import(join(root, 'packages/pixel/dist/index.js'))) as {
  checkPiecePicture: unknown;
};
const model = (await import(join(root, 'packages/model/dist/model.js'))) as {
  AnthropicModelClient: new () => object;
  OpenAIModelClient: new (name: string) => object;
  openaiImage: (prompt: string) => Promise<unknown>;
  openaiKeyFromEnv(): string | undefined;
  spendCapFromEnv(): number | undefined;
};

function stop(message: string): never {
  console.error(message);
  process.exit(2);
}
function readOptions() {
  try {
    return agent.parseMadeBenchOptions(values, model.spendCapFromEnv());
  } catch (error) {
    return stop((error as Error).message);
  }
}

const { limit, caps } = readOptions();
const all = agent.loadMadeIdeas();
const only = values.only?.split(',');
const missing = only?.filter((id) => !all.some((i) => i.id === id)) ?? [];
if (missing.length) stop(`No idea called ${missing.join(', ')} in benchmark/made/ideas.json.`);
const ideas = (only ? all.filter((i) => only.includes(i.id)) : all).slice(0, limit);

// Both keys are tried for free first: a run with one that doesn't work would pay for the other.
const balance = () => ludoBalance(process.env.LUDO_API_KEY);
if (!values.fake) {
  const credits = await balance();
  if (credits === undefined) stop('Ludo refused the key (LUDO_API_KEY) or gave no balance.');
  if (!(await openaiAnswers(model.openaiKeyFromEnv())))
    stop('OpenAI refused the key (OPENAI_API_KEY).');
  if (credits < caps.credits) {
    console.log(`Ludo has ${Math.floor(credits)} credits left, so that is the cap.`);
    caps.credits = Math.floor(credits);
  }
}
const plan = agent.madeBenchPlan(ideas);
const capWords = [
  `${caps.credits} credits`,
  `$${caps.openaiUsd} OpenAI`,
  `$${caps.claudeUsd} Claude`,
  ...(caps.totalUsd === undefined ? [] : [`$${caps.totalUsd} in all`]),
].join(', ');
console.log(
  `${ideas.length} ideas, ${plan.pieces} pieces, about ${plan.credits} Ludo credits. Caps: ${capWords}.${values.fake ? ' With free stand-ins: nothing is spent.' : ''}`,
);
if (plan.credits > caps.credits)
  console.log("The credits don't cover every piece: the ones that don't fit are skipped.");

const outRoot = values.fake
  ? join(root, 'games', 'generated', '.bench-made')
  : join(root, 'benchmark');
const claude = process.env.SPARKPLAY_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY;
const { run, dir } = await agent.runMadeBench({
  ideas,
  caps,
  outRoot,
  workDir: mkdtempSync(join(tmpdir(), 'bench-made-')),
  log: (line) => console.log(line),
  ...(values.fake
    ? { fake: true, steps: agent.fakeBenchSteps(checkPiecePicture) }
    : {
        ludoBalance: balance,
        steps: {
          draw: (prompt: string) => model.openaiImage(prompt),
          // As in the app: Claude checks when there's a Claude key, else OpenAI's mid model.
          checker: claude
            ? new model.AnthropicModelClient()
            : new model.OpenAIModelClient('gpt-6.1-terra'),
          checkerOn: claude ? 'claude' : 'openai',
          check: checkPiecePicture,
          makeModel: agent.makeLudoModel,
        },
      }),
});
const pieces = run.ideas.flatMap((i) => i.pieces);
const good = pieces.filter((p) => ['made', 'sprite', 'drawn'].includes(p.end)).length;
if (run.stopped) console.error(`Stopped early: ${run.stopped}`);
console.log(
  `${good} of ${pieces.length} pieces came out; ${run.spent.credits} Ludo credits, $${run.spent.openaiUsd.toFixed(2)} OpenAI, $${run.spent.claudeUsd.toFixed(2)} Claude${values.fake ? ' (on paper)' : ''}. Report: ${join(outRoot, 'MADE.md')}; models: ${join(dir, 'library')}`,
);
