import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameSpecSchema, type GameSpec } from '@sparkplay/spec';
import { classifyEditRequest, CLASSIFIER_ROLE } from './classifier.js';
import { repoRoot } from './manual.js';
import { FakeModelClient } from '@sparkplay/model';

const launch: GameSpec = GameSpecSchema.parse(
  JSON.parse(readFileSync(join(repoRoot, 'packages/spec/examples/dragon-star-dash.json'), 'utf8')),
);
const json = (o: unknown) => `\`\`\`json\n${JSON.stringify(o)}\n\`\`\``;
const answer = (o: unknown) => new FakeModelClient(() => json(o));
const kid = (value: unknown) => ({ value, source: 'kid', locked: false });

describe('classifyEditRequest', () => {
  it('a tweak is minor', async () => {
    const result = await classifyEditRequest({
      launch,
      request: 'can the music be spooky',
      model: answer({
        patch: [{ op: 'replace', path: '/flavor/music/value', value: 'spooky' }],
        summary: 'Spooky music.',
      }),
    });
    expect(result).toMatchObject({ category: 'minor', summary: 'Spooky music.', calls: 1 });
    expect(result.proposed?.flavor.music?.value).toBe('spooky');
    expect(result.drift).toBeGreaterThan(0);
  });

  it('a feel tweak written as a plain-string note is still a small change', async () => {
    const result = await classifyEditRequest({
      launch,
      request: 'add more stars',
      model: answer({
        patch: [{ op: 'add', path: '/notes/-', value: 'Lots more stars in every level.' }],
        summary: 'More stars.',
      }),
    });
    expect(result.category).toBe('minor');
    expect(result.proposed?.notes.at(-1)).toEqual(kid('Lots more stars in every level.'));
  });

  it('tells the model to put feel tweaks in notes, never in core fields', () => {
    expect(CLASSIFIER_ROLE).toMatch(/Never reword the hero's role or the goal/);
    expect(CLASSIFIER_ROLE).toMatch(/how the hero moves .* goes in that core field/);
    expect(CLASSIFIER_ROLE).toMatch(/"path": "\/notes\/-"/);
  });

  it('a new enemy is an extension', async () => {
    const result = await classifyEditRequest({
      launch,
      request: 'add an owl that flies back and forth',
      model: answer({
        patch: [
          { op: 'add', path: '/flavor/enemies', value: kid([{ name: 'owl', behavior: 'patrol' }]) },
        ],
        summary: 'An owl patrols the sky.',
      }),
    });
    expect(result.category).toBe('extension');
    expect(result.reasons).toEqual(['enemies: added owl']);
  });

  it('touching the locked core is a new game, even if the model wrote it as a patch', async () => {
    const result = await classifyEditRequest({
      launch,
      request: 'make the dragon walk and jump instead',
      model: answer({
        patch: [{ op: 'replace', path: '/core/movement/value', value: 'platformer' }],
        summary: 'The dragon walks and jumps.',
      }),
    });
    expect(result).toMatchObject({ category: 'new-game', drift: 1 });
    expect(result.reasons).toEqual(['movement: flying -> platformer']);
  });

  it('drift is measured from the launch spec, not the current version', async () => {
    const current = structuredClone(launch);
    current.flavor.setting = { value: 'under the sea', source: 'kid', locked: false };
    current.flavor.artStyle = { value: 'watercolor', source: 'kid', locked: false };
    current.core.hero.look = { value: 'a blue fish shape', source: 'kid', locked: false };
    current.flavor.collectibles = { value: [{ name: 'pearl' }], source: 'kid', locked: false };
    const result = await classifyEditRequest({
      launch,
      current,
      request: 'swap the storm clouds for jellyfish',
      model: answer({
        patch: [{ op: 'replace', path: '/flavor/hazards/value', value: [{ name: 'jellyfish' }] }],
        summary: 'Jellyfish instead of clouds.',
      }),
    });
    expect(result.category).toBe('new-game');
    expect(result.reasons[0]).toMatch(/Too different from the launched game/);
  });

  it('passes through new-game and flag answers', async () => {
    const racing = await classifyEditRequest({
      launch,
      request: 'make it a car racing game',
      model: answer({ newGame: true, summary: 'A racing game is a new game.' }),
    });
    expect(racing).toMatchObject({ category: 'new-game', drift: 1 });
    const flagged = await classifyEditRequest({
      launch,
      request: 'put my friend Sam Jones from school in it',
      model: answer({ flag: 'A real person and their school.' }),
    });
    expect(flagged).toMatchObject({
      category: 'flagged',
      summary: 'A real person and their school.',
    });
  });

  it('sends bad answers back once, then flags for a person', async () => {
    const fixed = new FakeModelClient((_, call) =>
      call === 0
        ? json({
            patch: [{ op: 'replace', path: '/flavor/difficulty/value', value: 'super hard' }],
          })
        : json({ patch: [{ op: 'replace', path: '/flavor/difficulty/value', value: 'hard' }] }),
    );
    const ok = await classifyEditRequest({ launch, request: 'harder', model: fixed });
    expect(ok).toMatchObject({ category: 'minor', calls: 2 });
    expect(fixed.requests[1]!.messages.at(-1)!.content).toContain('difficulty');

    const never = await classifyEditRequest({
      launch,
      request: '???',
      model: new FakeModelClient(() => 'I am not sure.'),
    });
    expect(never).toMatchObject({ category: 'flagged', calls: 2 });
  });

  it('the prompt covers the child-safety flags', () => {
    for (const word of ['real people', 'franchise', 'personal information', 'When unsure, flag'])
      expect(CLASSIFIER_ROLE).toContain(word);
  });

  it('uses the instructions it is given', async () => {
    const systems: string[] = [];
    const model = new FakeModelClient((request) => {
      systems.push(request.system);
      return json({ flag: 'nope' });
    });
    await classifyEditRequest({ launch, request: 'x', model, system: 'Custom role.' });
    await classifyEditRequest({ launch, request: 'x', model });
    expect(systems).toEqual(['Custom role.', CLASSIFIER_ROLE]);
  });
});
