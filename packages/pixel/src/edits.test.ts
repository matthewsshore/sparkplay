import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { classifyEditRequest } from '@sparkplay/coder-agent';
import { FakeModelClient } from '@sparkplay/model';
import { GameSpecSchema, type GameSpec } from '@sparkplay/spec';
import {
  answerPendingEdit,
  EDIT_REPLIES,
  editLaunched,
  pixelEditTurn,
  startEditing,
  type EditClassification,
  type EditClassifier,
} from './edits.js';

const launch: GameSpec = GameSpecSchema.parse(
  JSON.parse(
    readFileSync(join(import.meta.dirname, '../../spec/examples/dragon-star-dash.json'), 'utf8'),
  ),
);
const withMusic = (music: string): GameSpec => {
  const spec = structuredClone(launch);
  spec.flavor.music = { value: music, source: 'kid', locked: false };
  return spec;
};

/** A fake classifier: answers with `result`, records requests. */
function fake(result: EditClassification): EditClassifier & { requests: string[] } {
  const requests: string[] = [];
  const classify = (o: { request: string }) => {
    requests.push(o.request);
    return Promise.resolve(result);
  };
  return Object.assign(classify, { requests });
}

describe('Pixel post-launch edits', () => {
  it('proposes a minor edit, and yes hands the plan to the rebuild', async () => {
    const classify = fake({
      category: 'minor',
      summary: 'The music gets spooky',
      reasons: ['music: dreamy and bouncy -> spooky'],
      proposed: withMusic('spooky'),
      drift: 0.03,
    });
    const result = await pixelEditTurn(startEditing(9, launch), 'make the music spooky', classify);
    expect(result.outcome).toBe('proposed');
    expect(result.reply).toBe('Cool idea! The music gets spooky. Want me to make that change?');
    expect(result.plan).toMatchObject({ category: 'minor', request: 'make the music spooky' });
    expect(result.state.pending?.spec.flavor.music?.value).toBe('spooky');
    // Nothing changes until the kid says yes and the rebuild passes.
    expect(result.state.current).toBe(launch);

    const yes = answerPendingEdit(result.state, true);
    expect(yes.plan?.spec.flavor.music?.value).toBe('spooky');
    expect(yes.state.pending).toBeUndefined();
    expect(yes.reply).toBe(EDIT_REPLIES.yes.middle);
    const rebuilt = editLaunched(yes.state, yes.plan!.spec);
    expect(rebuilt.current.flavor.music?.value).toBe('spooky');
    expect(rebuilt.launch).toBe(launch);
  });

  it('no drops the pending edit', async () => {
    const classify = fake({
      category: 'minor',
      summary: 'Spooky music.',
      reasons: [],
      proposed: withMusic('spooky'),
      drift: 0.03,
    });
    const { state } = await pixelEditTurn(startEditing(6, launch), 'spooky music', classify);
    const no = answerPendingEdit(state, false);
    expect(no.plan).toBeUndefined();
    expect(no.state.pending).toBeUndefined();
    expect(no.state.current).toBe(launch);
    expect(no.reply).toBe(EDIT_REPLIES.no.little);
    expect(() => answerPendingEdit(no.state, true)).toThrow(/no edit waiting/);
  });

  it('says an extension adds something new', async () => {
    const proposed = structuredClone(launch);
    proposed.flavor.enemies = {
      value: [{ name: 'owl', behavior: 'patrol' }],
      source: 'kid',
      locked: false,
    };
    const result = await pixelEditTurn(
      startEditing(12, launch),
      'add an owl',
      fake({
        category: 'extension',
        summary: 'An owl patrols the sky.',
        reasons: [],
        proposed,
        drift: 0.1,
      }),
    );
    expect(result.outcome).toBe('proposed');
    expect(result.plan?.category).toBe('extension');
    expect(result.reply).toBe(
      "That's a bigger addition. An owl patrols the sky. Want me to add it?",
    );
  });

  it('steers a new-game request to "start a new game" and changes nothing', async () => {
    const state = startEditing(8, launch);
    const result = await pixelEditTurn(
      state,
      'make it a racing game with cars',
      fake({ category: 'new-game', summary: 'A racing game.', reasons: [], drift: 1 }),
    );
    expect(result.outcome).toBe('new-game');
    expect(result.reply).toBe(EDIT_REPLIES.newGame.middle);
    expect(result.newGameIdea).toBe('make it a racing game with cars');
    expect(result.plan).toBeUndefined();
    expect(result.state.pending).toBeUndefined();
    expect(result.state.current).toBe(launch);
  });

  it('flags unsafe requests with a friendly reply and a safety event', async () => {
    const result = await pixelEditTurn(
      startEditing(10, launch),
      'put my teacher in the game',
      fake({
        category: 'flagged',
        summary: 'A real person.',
        reasons: ['A real person.'],
        drift: 0,
      }),
    );
    expect(result.outcome).toBe('flagged');
    expect(result.reply).toBe(EDIT_REPLIES.flagged.middle);
    expect(result.state.safetyEvents).toEqual([
      { turn: 1, kind: 'flag', detail: 'Edit request flagged: A real person.' },
    ]);
  });

  it('flags the request when the classifier fails', async () => {
    const result = await pixelEditTurn(startEditing(10, launch), 'bigger stars', () =>
      Promise.reject(new Error('overloaded')),
    );
    expect(result.outcome).toBe('flagged');
    expect(result.state.safetyEvents.map((e) => e.kind)).toEqual(['model-error']);
  });

  it('says so when nothing would change', async () => {
    const result = await pixelEditTurn(
      startEditing(11, launch),
      'make it fly',
      fake({ category: 'minor', summary: '', reasons: [], proposed: launch, drift: 0 }),
    );
    expect(result.outcome).toBe('no-change');
    expect(result.state.pending).toBeUndefined();
  });

  it('removes personal information before the classifier sees it', async () => {
    const classify = fake({
      category: 'minor',
      summary: 'Send it to kid@example.com',
      reasons: [],
      proposed: withMusic('happy'),
      drift: 0.03,
    });
    const result = await pixelEditTurn(
      startEditing(10, launch),
      'happy music and email it to kid@example.com',
      classify,
    );
    expect(classify.requests[0]).not.toContain('kid@example.com');
    expect(result.state.messages.map((m) => m.text).join(' ')).not.toContain('kid@example.com');
    expect(result.reply).not.toContain('kid@example.com');
    expect(result.plan?.request).not.toContain('kid@example.com');
    expect(result.state.safetyEvents[0]?.kind).toBe('personal-info');
  });

  it('a new request replaces the pending edit', async () => {
    const first = await pixelEditTurn(
      startEditing(10, launch),
      'spooky music',
      fake({
        category: 'minor',
        summary: 'Spooky.',
        reasons: [],
        proposed: withMusic('spooky'),
        drift: 0,
      }),
    );
    const second = await pixelEditTurn(
      first.state,
      'make it a racing game',
      fake({ category: 'new-game', summary: '', reasons: [], drift: 1 }),
    );
    expect(second.state.pending).toBeUndefined();
  });

  it("works with the coder agent's edit classifier", async () => {
    const model = new FakeModelClient(
      () =>
        '```json\n' +
        JSON.stringify({
          patch: [{ op: 'replace', path: '/core/movement/value', value: 'platformer' }],
          summary: 'The dragon walks and jumps.',
        }) +
        '\n```',
    );
    const classify: EditClassifier = (o) => classifyEditRequest({ ...o, model });
    const result = await pixelEditTurn(startEditing(9, launch), 'make it walk and jump', classify);
    // Movement is locked at launch, so this is a new game even though it came back as a patch.
    expect(result.outcome).toBe('new-game');
    expect(result.state.current).toBe(launch);
  });
});
