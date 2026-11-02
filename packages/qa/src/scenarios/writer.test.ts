import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { GameManifestSchema, GameSpecSchema } from '@sparkplay/spec';
import {
  gameFacts,
  parseScenarioAnswer,
  saveSpecScenarios,
  scenarioRequestText,
  scenariosStillValid,
  scenarioWriterSystemPrompt,
  writeScenarios,
  type TextModel,
} from './writer.js';

const root = join(import.meta.dirname, '..', '..', '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const spec = GameSpecSchema.parse(JSON.parse(read('packages/spec/examples/dragon-star-dash.json')));
const manifest = GameManifestSchema.parse(
  JSON.parse(read('games/reference/dragon-star-dash/src/manifest.json')),
);
const handWritten = readdirSync(join(root, 'games/reference/dragon-star-dash/scenarios'))
  .sort()
  .map((f) => JSON.parse(read(`games/reference/dragon-star-dash/scenarios/${f}`)) as unknown);
const answer = (list: unknown) =>
  `- stars score\n- clouds hurt\n\n\`\`\`json\n${JSON.stringify(list, null, 2)}\n\`\`\`\n`;

/** A fake model that returns the given answers in order. */
const fakeModel = (answers: string[]): TextModel & { requests: unknown[] } => {
  const requests: unknown[] = [];
  return {
    requests,
    generate(request) {
      requests.push(structuredClone(request));
      return Promise.resolve({ text: answers[Math.min(requests.length - 1, answers.length - 1)]! });
    },
  };
};

const temps: string[] = [];
afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('scenario writer prompt', () => {
  it('gives the format doc and worked examples, and nothing from the coder', () => {
    const system = scenarioWriterSystemPrompt();
    expect(system).toContain('<scenario_format>');
    expect(system).toContain('waitUntil');
    expect(system).toContain('<example game="dragon-star-dash">');
    expect(system).toContain('a storm cloud costs a life');
    expect(system).not.toContain('coder agent');
  });

  it('describes the game by its names, not its implementation', () => {
    const facts = gameFacts(manifest);
    expect(facts).toContain('storm-cloud');
    expect(facts).toContain('(the player)');
    expect(facts).toContain('Rules:');
    // No hook or script details.
    expect(facts).not.toContain('script');
    const request = scenarioRequestText(spec, manifest);
    expect(request).toContain('<game_spec>');
    expect(request).toContain('<game_facts>');
  });
});

describe('parseScenarioAnswer', () => {
  it('accepts the hand-written reference scenarios', () => {
    const result = parseScenarioAnswer(answer(handWritten), manifest);
    expect(result.errors).toEqual([]);
    expect(result.scenarios).toHaveLength(handWritten.length);
  });

  it('flags entities the game does not have', () => {
    const list = [
      ...handWritten,
      { name: 'moons score', steps: [{ do: 'teleport', to: { entity: 'moon' } }] },
    ];
    const result = parseScenarioAnswer(answer(list), manifest);
    expect(result.errors).toEqual([
      expect.stringContaining('there is no entity "moon" in the game'),
    ]);
  });

  it('checks the count, the JSON and each step', () => {
    expect(parseScenarioAnswer(answer([handWritten[0]]), manifest).errors[0]).toMatch(
      /Write 3 to 8 scenarios/,
    );
    expect(parseScenarioAnswer('no block here', manifest).errors[0]).toMatch(/no ```json block/);
    expect(parseScenarioAnswer('```json\n[ oops\n```', manifest).errors[0]).toMatch(
      /not valid JSON/,
    );
    const bad = [...handWritten, { name: 'x', steps: [{ do: 'fly' }] }];
    expect(parseScenarioAnswer(answer(bad), manifest).errors[0]).toMatch(/^scenario 3: steps\.0/);
  });
});

describe('writeScenarios', () => {
  it('returns valid scenarios from a good answer in one call', async () => {
    const model = fakeModel([answer(handWritten)]);
    const result = await writeScenarios({ spec, manifest, model, system: 'format' });
    expect(result).toMatchObject({ ok: true, calls: 1, errors: [] });
    expect(result.scenarios).toHaveLength(3);
  });

  it('sends readable errors back once', async () => {
    const model = fakeModel([answer([handWritten[0]]), answer(handWritten)]);
    const result = await writeScenarios({ spec, manifest, model, system: 'format' });
    expect(result).toMatchObject({ ok: true, calls: 2 });
    const second = model.requests[1] as { messages: { content: string }[] };
    expect(second.messages.at(-1)!.content).toContain('Write 3 to 8 scenarios');
  });

  it('gives up after the fix round', async () => {
    const model = fakeModel(['nothing useful']);
    const result = await writeScenarios({ spec, manifest, model, system: 'format' });
    expect(result).toMatchObject({ ok: false, calls: 2 });
    expect(result.errors.length).toBeGreaterThan(0);
  });
});

describe('saveSpecScenarios', () => {
  it('replaces earlier spec scenarios and keeps hand-written ones', () => {
    const game = mkdtempSync(join(tmpdir(), 'spec-scenarios-'));
    temps.push(game);
    mkdirSync(join(game, 'scenarios'));
    writeFileSync(join(game, 'scenarios', 'by-hand.json'), '{}');
    writeFileSync(join(game, 'scenarios', 'spec-9.json'), '{}');
    const scenarios = parseScenarioAnswer(answer(handWritten), manifest).scenarios;
    const files = saveSpecScenarios(game, scenarios);
    expect(files).toHaveLength(3);
    expect(readdirSync(join(game, 'scenarios')).sort()).toEqual([
      'by-hand.json',
      'spec-1.json',
      'spec-2.json',
      'spec-3.json',
    ]);
    expect(existsSync(join(game, 'scenarios', 'spec-9.json'))).toBe(false);
  });

  it('knows when a rebuild renamed an entity the scenarios use', () => {
    const scenarios = parseScenarioAnswer(answer(handWritten), manifest).scenarios;
    expect(scenariosStillValid(scenarios, manifest)).toBe(true);
    const entities = { ...manifest.entities };
    delete entities['storm-cloud'];
    expect(scenariosStillValid(scenarios, { ...manifest, entities })).toBe(false);
  });
});
