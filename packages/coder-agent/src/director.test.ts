import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FakeModelClient } from '@sparkplay/model';
import { GameSpecSchema } from '@sparkplay/spec';
import { directGame, directorSystem, engineSummary } from './director.js';
import { repoRoot } from './manual.js';

const read = (p: string) => readFileSync(join(repoRoot, p), 'utf8');
const spec = GameSpecSchema.parse(JSON.parse(read('packages/spec/examples/dragon-star-dash.json')));
const design = JSON.parse(read('packages/spec/examples/designs/star-dragon.json')) as Record<
  string,
  unknown
>;
const json = (value: unknown) => `Here it is.\n\n\`\`\`json\n${JSON.stringify(value)}\n\`\`\`\n`;
const questions = {
  questions: [
    {
      question: 'Should your dragon fly or walk?',
      choices: ['Fly', 'Walk'],
      about: 'hero movement',
    },
  ],
};

describe('Game Director', () => {
  it('writes a validated design from the plan', async () => {
    const model = new FakeModelClient(() => json({ design }));
    const result = await directGame({
      spec,
      model,
      age: 7,
      kidMessages: ['a dragon that gets stars'],
    });
    expect(result).toMatchObject({ kind: 'design', calls: 1 });
    if (result.kind === 'design') expect(result.design.hero.id).toBe('dragon');
    const ask = model.requests[0]!.messages[0]!.content as string;
    expect(ask).toContain('<kid_plan>');
    expect(ask).toContain('<kid_age>7</kid_age>');
    expect(ask).toContain('- a dragon that gets stars');
  });

  it('asks the kid questions in an early round, with tap choices', async () => {
    const model = new FakeModelClient(() => json(questions));
    const result = await directGame({ spec, model, round: 1, maxRounds: 2 });
    expect(result).toEqual({
      kind: 'questions',
      calls: 1,
      questions: [
        {
          question: 'Should your dragon fly or walk?',
          choices: ['Fly', 'Walk'],
          about: 'hero movement',
        },
      ],
    });
  });

  it('must design on the last round, using the answers so far', async () => {
    const model = new FakeModelClient((_, call) =>
      call === 0 ? json(questions) : json({ design }),
    );
    const result = await directGame({
      spec,
      model,
      round: 2,
      maxRounds: 2,
      answers: [{ question: 'Should your dragon fly or walk?', answer: 'Fly' }],
    });
    expect(result.kind).toBe('design');
    expect(model.requests[0]!.messages[0]!.content).toContain('last round');
    expect(model.requests[0]!.messages[0]!.content).toContain(
      'Should your dragon fly or walk? → Fly',
    );
    expect(model.requests[1]!.messages.at(-1)!.content).toContain(
      'write the design, not questions',
    );
  });

  it('sends problems back until the design is right, then gives up', async () => {
    const broken = {
      ...design,
      rules: { ...(design.rules as object), win: { type: 'collect', target: 'moon', count: 5 } },
    };
    const fixed = new FakeModelClient((_, call) =>
      call === 0 ? json({ design: broken }) : json({ design }),
    );
    const result = await directGame({ spec, model: fixed });
    expect(result).toMatchObject({ kind: 'design', calls: 2 });
    expect(fixed.requests[1]!.messages.at(-1)!.content).toContain(
      '"moon" is not one of the things',
    );

    const never = new FakeModelClient(() => 'no json here');
    const failed = await directGame({ spec, model: never, maxFixRounds: 1 });
    expect(failed).toMatchObject({ kind: 'failed', calls: 2 });

    const badQuestions = new FakeModelClient((_, call) =>
      call === 0
        ? json({ questions: [{ question: 'Hi?', choices: ['Only one'] }] })
        : json({ design }),
    );
    expect((await directGame({ spec, model: badQuestions })).kind).toBe('design');
  });

  it('knows what the engine can make, including the model library and an example', () => {
    const summary = engineSummary(['cat', 'fox']);
    expect(summary).toContain('top-down');
    expect(summary).toContain('space-station');
    expect(summary).toContain('forest');
    expect(summary).toContain('cat, fox');
    const system = directorSystem();
    expect(system).toContain('Game Director');
    expect(system).toContain('"designVersion": 1');
    expect(system).toMatch(/Never ask for names/);
  });
});
