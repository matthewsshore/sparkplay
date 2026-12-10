/**
 * The QA agent's scenario writer: turns a Game Spec into scenario tests (layer 3c). It has its
 * own prompt and its own conversation, separate from the coder's: it sees what the kid asked for
 * (the spec) and only the names it needs from the built game (entity ids, scenes), never the
 * coder's reasoning, so its tests check the kid's promises rather than the coder's choices.
 *
 * The model is passed in (any client with `generate`), so QA doesn't depend on a model SDK.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_DISPLAY, type GameManifest, type GameSpec } from '@sparkplay/spec';
import { parseScenario } from './load.js';
import { spawnFacts } from './spawn-waits.js';
import type { Scenario } from './schema.js';

/** The part of a model client the writer needs (the coder agent's clients fit). */
export interface TextModel {
  generate(request: {
    system: string;
    messages: { role: 'user' | 'assistant'; content: string }[];
  }): Promise<{ text: string }>;
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

/** Fewest and most scenarios asked for. */
export const MIN_SCENARIOS = 3;
export const MAX_SCENARIOS = 8;

export const SCENARIO_WRITER_ROLE = `You are the Sparkplay QA agent. A kid described a game; an AI built it. You write scenario tests that check the built game keeps the promises in the kid's Game Spec: the hero moves the way they asked, collecting and scoring work, hazards and enemies hurt, lives run out, the game can be won the way the spec says and lost the way the spec says.

Test what the spec promises, not how the game happens to be built. Use the game facts only for names (entity ids, scenes) and sizes. Prefer checks a kid would notice. Don't test things the spec leaves open (exact points, speeds, layouts) except loosely (with > or <). When waiting for a new copy of something a spawner makes, wait longer than its spawn time (the game facts list them).

You can't see the map. Walls, water and other solid things (the game facts list them) block the hero, so never test that the hero gets somewhere, or gets away from something, by moving for a while: whether the hero can outrun a chaser is checked by QA from the speeds, not by a scenario. To check that the controls move the hero, start from where the player starts (no teleport) and only check that its position changed. Never teleport the hero onto or right beside a solid thing and then move it toward that thing.

The game's scripts can add warnings and delays the facts don't show (a shadow before a swoop, a pause before a door opens). When a test waits for something the spec says happens after a while, wait at least twice as long as the spec says, and at least 5 seconds.

When the last life is lost the game is over (its status becomes "lost") and the kid taps "Play again" to start over: the platform restarts it, not the game. So a promise like "after the last life the game restarts at level 1 with 5 lives" is tested as: the game is lost when the last life goes. Never write a scenario that waits for the game to restart, refill lives or go back to the first level by itself after it is lost.

Answer with ${MIN_SCENARIOS} to ${MAX_SCENARIOS} scenarios as one \`\`\`json block holding a list, and nothing else in code blocks. Before the block, write one short line per scenario saying which spec promise it checks.`;

/** Short facts about the built game: what the writer needs to name things. */
export function gameFacts(manifest: GameManifest): string {
  const display = { ...DEFAULT_DISPLAY, ...manifest.display };
  const entities = Object.entries(manifest.entities).map(
    ([id, e]) =>
      `- ${id}${id === manifest.player ? ' (the player)' : ''}: ${e.behaviors.map((b) => b.type).join(', ') || 'no behaviors'}`,
  );
  const scenes = manifest.scenes.map((s, i) => {
    const size = s.size ?? display;
    const spawned = [...new Set(s.spawns.map((sp) => sp.entity))].join(', ');
    const start = s.spawns.find(
      (sp): sp is Extract<typeof sp, { place: 'at' }> =>
        sp.place === 'at' && sp.entity === manifest.player,
    );
    const where = start ? `; the player starts at (${start.x}, ${start.y})` : '';
    const endless = s.ground?.endless
      ? '; endless ground: the world goes on in every direction, so there are no edges or walls to reach'
      : '';
    return `- scene ${i} "${s.id}": ${size.width} x ${size.height} world pixels${where}${endless}; spawns ${spawned || 'nothing'}`;
  });
  const spawns = spawnFacts(manifest);
  const solids = Object.entries(manifest.entities)
    .filter(([id, e]) => id !== manifest.player && e.behaviors.some((b) => b.type === 'solid'))
    .map(([id]) => id);
  return [
    `Title: ${manifest.title}`,
    `Screen: ${display.width} x ${display.height} pixels. Controls: ${manifest.controls ?? 'default'}.`,
    `Rules: ${JSON.stringify(manifest.rules)}`,
    'Entities (ids to use in scenarios):',
    ...entities,
    'Scenes:',
    ...scenes,
    ...(spawns.length
      ? ['Spawners (new copies arrive this often: wait at least this long for one):', ...spawns]
      : []),
    ...(solids.length
      ? [`Solid things (they block the hero; where they stand is not listed): ${solids.join(', ')}`]
      : []),
  ].join('\n');
}

/** Hand-written reference scenarios with their specs, as worked examples. */
function examples(): string {
  const pairs = [
    ['dragon-star-dash', 'dragon-star-dash'],
    ['cat-vs-broccoli', 'cat-vs-broccoli'],
  ] as const;
  return pairs
    .map(([specName, game]) => {
      const spec = readFileSync(
        join(repoRoot, 'packages/spec/examples', `${specName}.json`),
        'utf8',
      );
      const manifest = JSON.parse(
        readFileSync(join(repoRoot, 'games/reference', game, 'src/manifest.json'), 'utf8'),
      ) as GameManifest;
      const dir = join(repoRoot, 'games/reference', game, 'scenarios');
      const scenarios = readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as unknown);
      return `<example game="${game}">\n<game_spec>\n${spec}</game_spec>\n<game_facts>\n${gameFacts(manifest)}\n</game_facts>\n<scenarios>\n${JSON.stringify(scenarios, null, 2)}\n</scenarios>\n</example>`;
    })
    .join('\n\n');
}

export function scenarioWriterSystemPrompt(): string {
  const format = readFileSync(join(repoRoot, 'docs/qa/scenarios.md'), 'utf8');
  return `${SCENARIO_WRITER_ROLE}\n\n<scenario_format>\n${format}</scenario_format>\n\n${examples()}`;
}

/** Told to the writer when the build is a sneak peek. */
/** Most game time (seconds) a sneak-peek scenario may spend in `wait` steps. */
export const PEEK_WAIT_LIMIT = 50;

export const SNEAK_PEEK_NOTE = `This build is a sneak peek: only scene 0 plays, and the peek ends after about 75 seconds of play (then \`status\` reads "peek-over"). Winning scene 0 ends the peek and \`status\` reads "won"; the game never moves to scene 1. Test only what happens in scene 0: no \`sceneIndex\` above 0, nothing that needs a later level, and no scenario that waits more than ${PEEK_WAIT_LIMIT} seconds in total (so don't test a long timer running out).`;

/**
 * How the writer is told to test a Game Director's promises: one scenario each, named after it.
 * How the game is won is left out: QA's rule check plays the win rule in plain code.
 */
export const PROMISES_NOTE = `The game was built from a design that makes the promises below. Write one scenario for each promise, named after it (a promise only a person could judge by looking, skip). Don't write a scenario for how the game is won: QA checks that by playing the win rule.`;

export function scenarioRequestText(
  spec: GameSpec,
  manifest: GameManifest,
  options: { sneakPeek?: boolean; promises?: readonly string[] } = {},
): string {
  const peek = options.sneakPeek ? `\n\n${SNEAK_PEEK_NOTE}` : '';
  const promises = options.promises?.length
    ? `\n\n${PROMISES_NOTE}\n\n<promises>\n${options.promises.map((p) => `- ${p}`).join('\n')}\n</promises>`
    : '';
  return `Write scenario tests for this game.${peek}${promises}\n\n<game_spec>\n${JSON.stringify(spec, null, 2)}\n</game_spec>\n\n<game_facts>\n${gameFacts(manifest)}\n</game_facts>`;
}

/** Seconds a scenario spends in plain `wait` steps. */
function waitSeconds(scenario: Scenario): number {
  return scenario.steps.reduce(
    (sum, step) => sum + ('do' in step && step.do === 'wait' ? step.seconds : 0),
    0,
  );
}

/** True when a scenario needs a scene after the first (impossible in a sneak peek). */
function needsLaterScene(scenario: Scenario): boolean {
  return scenario.steps.some((step) => {
    if (!('expect' in step) || step.expect !== 'sceneIndex') return false;
    const value = step.value;
    if (typeof value !== 'number') return false;
    switch (step.op) {
      case '==':
      case '>=':
        return value >= 1;
      case '>':
        return value >= 0;
      default:
        return false;
    }
  });
}

/** Entity ids a scenario uses (teleport targets and quantities). */
function entityRefs(scenario: Scenario): string[] {
  const refs: string[] = [];
  for (const step of scenario.steps) {
    if ('do' in step && step.do === 'teleport' && 'entity' in step.to) refs.push(step.to.entity);
    const quantity = 'save' in step ? step.save : 'expect' in step ? step.expect : undefined;
    const m = quantity?.match(/^(count|collected|defeated)\.(.+)$/);
    if (m) refs.push(m[2]!);
  }
  return refs;
}

/** Validates the writer's answer: format, count, and entity ids that exist in the game. */
export function parseScenarioAnswer(
  text: string,
  manifest: GameManifest,
  options: { sneakPeek?: boolean } = {},
): { scenarios: Scenario[]; errors: string[] } {
  const block = /```json\s*\n([\s\S]*?)```/.exec(text);
  if (!block) return { scenarios: [], errors: ['There is no ```json block.'] };
  let json: unknown;
  try {
    json = JSON.parse(block[1]!);
  } catch (error) {
    return {
      scenarios: [],
      errors: [`The JSON block is not valid JSON: ${(error as Error).message}`],
    };
  }
  const list = Array.isArray(json) ? json : [json];
  const errors: string[] = [];
  if (list.length < MIN_SCENARIOS || list.length > MAX_SCENARIOS)
    errors.push(`Write ${MIN_SCENARIOS} to ${MAX_SCENARIOS} scenarios (got ${list.length}).`);
  const scenarios: Scenario[] = [];
  list.forEach((item, i) => {
    const result = parseScenario(item);
    if (!result.scenario) {
      errors.push(...result.errors.map((e) => `scenario ${i}: ${e}`));
      return;
    }
    const unknown = entityRefs(result.scenario).filter((id) => !(id in manifest.entities));
    for (const id of new Set(unknown))
      errors.push(
        `scenario ${i} ("${result.scenario.name}"): there is no entity "${id}" in the game.`,
      );
    const later = options.sneakPeek === true && needsLaterScene(result.scenario);
    if (later)
      errors.push(
        `scenario ${i} ("${result.scenario.name}"): this is a sneak peek, so only scene 0 plays; don't expect a later scene.`,
      );
    const waited = waitSeconds(result.scenario);
    const tooLong = options.sneakPeek === true && waited > PEEK_WAIT_LIMIT;
    if (tooLong)
      errors.push(
        `scenario ${i} ("${result.scenario.name}"): it waits ${waited} seconds, but a sneak peek ends after about 75 seconds; keep waits under ${PEEK_WAIT_LIMIT} seconds in total.`,
      );
    if (unknown.length === 0 && !later && !tooLong) scenarios.push(result.scenario);
  });
  return { scenarios, errors };
}

export interface WriteScenariosResult {
  ok: boolean;
  scenarios: Scenario[];
  /** Problems left after the last fix round. */
  errors: string[];
  calls: number;
}

/** Asks the model for scenarios; invalid answers go back once with readable errors. */
export async function writeScenarios(options: {
  spec: GameSpec;
  manifest: GameManifest;
  model: TextModel;
  maxFixRounds?: number;
  system?: string;
  /** The build is a sneak peek: only the first scene plays. */
  sneakPeek?: boolean;
  /** A Game Director's promises (not how the game is won): one scenario each. */
  promises?: readonly string[];
}): Promise<WriteScenariosResult> {
  const peek = { sneakPeek: options.sneakPeek ?? false };
  const system = options.system ?? scenarioWriterSystemPrompt();
  const messages: { role: 'user' | 'assistant'; content: string }[] = [
    {
      role: 'user',
      content: scenarioRequestText(options.spec, options.manifest, {
        ...peek,
        ...(options.promises && { promises: options.promises }),
      }),
    },
  ];
  const maxRounds = options.maxFixRounds ?? 1;
  for (let round = 0, calls = 1; ; round++, calls++) {
    const response = await options.model.generate({ system, messages: [...messages] });
    messages.push({ role: 'assistant', content: response.text });
    const parsed = parseScenarioAnswer(response.text, options.manifest, peek);
    if (parsed.errors.length === 0)
      return { ok: true, scenarios: parsed.scenarios, errors: [], calls };
    if (round >= maxRounds) return { ok: false, ...parsed, calls };
    messages.push({
      role: 'user',
      content: `Some scenarios have problems. Fix them and answer again with the complete list.\n\n<errors>\n${parsed.errors.map((e) => `- ${e}`).join('\n')}\n</errors>`,
    });
  }
}

/** Writes spec scenarios into a game's scenarios folder as spec-<n>.json (replacing old ones). */
export function saveSpecScenarios(gameDir: string, scenarios: readonly Scenario[]): string[] {
  const dir = join(gameDir, 'scenarios');
  mkdirSync(dir, { recursive: true });
  for (const file of readdirSync(dir).filter((f) => /^spec-\d+\.json$/.test(f)))
    rmSync(join(dir, file));
  return scenarios.map((scenario, i) => {
    const file = join(dir, `spec-${i + 1}.json`);
    writeFileSync(file, `${JSON.stringify(scenario, null, 2)}\n`);
    return file;
  });
}

/** Spec scenarios that still name only entities in this manifest (ids can change on a rebuild). */
export function scenariosStillValid(
  scenarios: readonly Scenario[],
  manifest: GameManifest,
): boolean {
  return scenarios.every((s) => entityRefs(s).every((id) => id in manifest.entities));
}
