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
  SCENARIO_WRITER_ROLE,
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
    // The scene's real size, where the hero starts, and an endless world said plainly.
    expect(facts).toMatch(
      /scene 0 "[a-z-]+": \d+ x \d+ world pixels; the player starts at \(\d+, \d+\)/,
    );
    expect(facts).not.toContain('endless');
    const endless = structuredClone(manifest);
    endless.scenes[0]!.ground = { endless: {} } as never;
    expect(gameFacts(endless)).toContain('endless ground: the world goes on in every direction');
    // Solid things are named (so the writer doesn't push the hero into them), the hero never.
    expect(facts).not.toContain('Solid things');
    const walled = structuredClone(manifest);
    walled.entities['wall'] = { behaviors: [{ type: 'solid' }] } as never;
    expect(gameFacts(walled)).toContain(
      'Solid things (they block the hero; where they stand is not listed): wall',
    );
    const request = scenarioRequestText(spec, manifest);
    expect(request).toContain('<game_spec>');
    expect(request).toContain('<game_facts>');
  });
});

describe('the writer and game over', () => {
  it("doesn't guess the map or a script's timing", () => {
    expect(SCENARIO_WRITER_ROLE).toContain("You can't see the map");
    expect(SCENARIO_WRITER_ROLE).toContain('checked by QA from the speeds');
    expect(SCENARIO_WRITER_ROLE).toContain('at least twice as long as the spec says');
  });

  it('tests losing the last life as game over: the kid taps Play again, the game never restarts itself', () => {
    expect(SCENARIO_WRITER_ROLE).toContain('Play again');
    expect(SCENARIO_WRITER_ROLE).toMatch(
      /Never write a scenario that waits for the game to restart/,
    );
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

describe('sneak peeks', () => {
  const nextLevel = {
    name: 'the goal moves to the next level',
    steps: [{ do: 'waitUntil', expect: 'sceneIndex', op: '==', value: 1, seconds: 10 }],
  };
  const firstLevel = {
    name: 'starts on the first level',
    steps: [{ expect: 'sceneIndex', op: '==', value: 0 }],
  };

  it('tells the writer only the first scene plays', () => {
    expect(scenarioRequestText(spec, manifest, { sneakPeek: true })).toContain(
      'only scene 0 plays',
    );
    expect(scenarioRequestText(spec, manifest)).not.toContain('sneak peek');
  });

  it('rejects scenarios that need a later scene, only in a sneak peek', () => {
    const list = [...handWritten, nextLevel, firstLevel];
    const peek = parseScenarioAnswer(answer(list), manifest, { sneakPeek: true });
    expect(peek.errors).toEqual([
      'scenario 3 ("the goal moves to the next level"): this is a sneak peek, so only scene 0 plays; don\'t expect a later scene.',
    ]);
    expect(peek.scenarios.map((s) => s.name)).toContain('starts on the first level');
    expect(parseScenarioAnswer(answer(list), manifest).errors).toEqual([]);
  });

  it('rejects sneak-peek scenarios that wait longer than a peek lasts', () => {
    const longTimer = {
      name: 'running out the 90 second timer loses the game',
      steps: [
        { do: 'wait', seconds: 90 },
        { expect: 'status', op: '==', value: 'lost' },
      ],
    };
    const peek = parseScenarioAnswer(answer([...handWritten, longTimer]), manifest, {
      sneakPeek: true,
    });
    expect(peek.errors).toEqual([
      expect.stringMatching(/^scenario 3 .*waits 90 seconds, but a sneak peek ends after about 75/),
    ]);
    expect(parseScenarioAnswer(answer([...handWritten, longTimer]), manifest).errors).toEqual([]);
    expect(scenarioRequestText(spec, manifest, { sneakPeek: true })).toContain('75 seconds');
  });

  it('sends the later-scene error back to the writer', async () => {
    const model = fakeModel([answer([...handWritten, nextLevel]), answer(handWritten)]);
    const result = await writeScenarios({
      spec,
      manifest,
      model,
      system: 'format',
      sneakPeek: true,
    });
    expect(result).toMatchObject({ ok: true, calls: 2 });
    const first = model.requests[0] as { messages: { content: string }[] };
    expect(first.messages[0]!.content).toContain('This build is a sneak peek');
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

  it('asks for one scenario per design promise, leaving the win to the rule check', () => {
    const text = scenarioRequestText(spec, manifest, {
      promises: ['Touching storm-cloud costs a life.', 'A fireball removes a bird.'],
    });
    expect(text).toContain(
      '<promises>\n- Touching storm-cloud costs a life.\n- A fireball removes a bird.\n</promises>',
    );
    expect(text).toContain("Don't write a scenario for how the game is won");
    expect(scenarioRequestText(spec, manifest)).not.toContain('<promises>');
  });
});
