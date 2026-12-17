import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  EMPTY_DRAFT,
  FALLBACK_REPLY,
  pixelTurn,
  startConversation,
  withLookNote,
  type TextModel,
} from './pixel.js';

const fullSpec = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../spec/examples/dragon-star-dash.json'), 'utf8'),
) as { core: Record<string, unknown>; flavor: Record<string, unknown> };
const answer = (o: unknown) => `\`\`\`json\n${JSON.stringify(o)}\n\`\`\``;

/** A fake model: answers in order, records requests. */
function fake(
  answers: string[],
): TextModel & { requests: { system: string; messages: { content: string }[] }[] } {
  const requests: { system: string; messages: { content: string }[] }[] = [];
  return {
    requests,
    generate(request) {
      requests.push(structuredClone(request));
      return Promise.resolve({ text: answers[Math.min(requests.length - 1, answers.length - 1)]! });
    },
  };
}
const kid = (value: unknown) => ({ value, source: 'kid', locked: false });

describe('Pixel conversation', () => {
  it('greets every age with the same open question', () => {
    for (const age of [6, 9, 12])
      expect(startConversation(age).messages[0]!.text).toBe(
        "Hi, I'm Pixel! Tell me a little bit about the game you want to play!",
      );
  });

  it('applies the spec patch, tracks readiness and keeps the transcript', async () => {
    const model = fake([
      answer({
        reply: 'A flying dragon! What does it collect?',
        patch: [
          { op: 'add', path: '/core/hero', value: { role: kid('a dragon that flies') } },
          { op: 'add', path: '/core/movement', value: kid('flying') },
        ],
        safety: 'ok',
      }),
    ]);
    const result = await pixelTurn(startConversation(6), 'a dragon that flys', model);
    expect(result.reply).toBe('A flying dragon! What does it collect?');
    expect(result.state.draft.core.movement?.value).toBe('flying');
    expect(result.readiness.ready).toBe(false);
    // The journey's steps still to answer: the dragon is only words until a picture is picked.
    expect(result.readiness.missing.map((m) => m.field)).toEqual([
      'journey.style',
      'journey.goal',
      'journey.hero',
      'journey.place',
      'journey.extras',
    ]);
    // What the kid is never asked follows the kind of game.
    expect(result.state.draft.flavor.camera).toMatchObject({ value: 'side', source: 'assumed' });
    expect(result.state.draft.core.controls).toMatchObject({ value: 'tap', source: 'assumed' });
    expect(result.state.messages.map((m) => m.from)).toEqual(['pixel', 'kid', 'pixel']);
    expect(result.spec).toBeUndefined();
    // The model saw the age tone, the draft and what's still missing.
    const request = model.requests[0]!;
    expect(request.system).toContain('The kid is 5-7');
    expect(request.messages.at(-1)!.content).toContain('Ask only this next, in one short question');
    expect(request.messages.at(-1)!.content).toContain('jumping, running, flying or exploring');
  });

  it('returns the complete spec and assumptions once ready', async () => {
    const model = fake([
      answer({
        reply: "I'll make Dragon Star Dash! I picked tap controls. Shall I build it?",
        patch: [
          { op: 'replace', path: '/core', value: fullSpec.core },
          { op: 'replace', path: '/flavor', value: fullSpec.flavor },
        ],
        safety: 'ok',
      }),
    ]);
    // The kid has picked the look, and pictures of their dragon and their world.
    const state = {
      ...startConversation(9),
      guided: {
        style: { pick: ['cartoon'] },
        hero: { text: 'a dragon', picture: 'hero-1' },
        place: { text: 'the clouds', picture: 'world-1' },
      },
    };
    const result = await pixelTurn(state, 'yes all of that', model);
    expect(result.readiness.ready).toBe(true);
    expect(result.spec?.flavor.title?.value).toBe('Dragon Star Dash');
    expect(result.assumptions).toContain('Controls: tap');
  });

  it('removes personal information before the model, the transcript or the spec sees it', async () => {
    const model = fake([
      answer({ reply: "Let's make up a hero name instead!", patch: [], safety: 'ok' }),
    ]);
    const result = await pixelTurn(
      startConversation(10),
      'my name is Sam Jones, email sam@example.com',
      model,
    );
    const sent = JSON.stringify(model.requests[0]);
    expect(sent).not.toContain('Sam Jones');
    expect(sent).not.toContain('sam@example.com');
    expect(result.state.messages[1]!.text).toBe('my name is [removed], email [removed]');
    expect(result.state.safetyEvents).toEqual([
      {
        turn: 1,
        kind: 'personal-info',
        detail: "Removed from the kid's message: email, full-name",
      },
    ]);
  });

  it('rejects a patch that puts personal information in the spec', async () => {
    const model = fake([
      answer({
        reply: 'ok',
        patch: [{ op: 'add', path: '/flavor/setting', value: kid('Lincoln Elementary School') }],
      }),
      answer({
        reply: 'A made-up school it is!',
        patch: [{ op: 'add', path: '/flavor/setting', value: kid('a magic school') }],
      }),
    ]);
    const result = await pixelTurn(startConversation(10), 'set it in a school', model);
    expect(result.calls).toBe(2);
    expect(result.state.draft.flavor.setting?.value).toBe('a magic school');
    expect(model.requests[1]!.messages.at(-1)!.content).toContain(
      'must not contain personal information',
    );
  });

  it('logs redirects and refusals for review', async () => {
    const model = fake([
      answer({
        reply: "Let's make our own hero instead of Mario!",
        patch: [],
        safety: 'redirect',
        safetyNote: 'franchise character',
      }),
    ]);
    const result = await pixelTurn(startConversation(8), 'a mario game', model);
    expect(result.safety).toBe('redirect');
    expect(result.state.safetyEvents).toEqual([
      { turn: 1, kind: 'redirect', detail: 'franchise character' },
    ]);
  });

  it('keeps the spec unchanged when the model fails twice, and still answers', async () => {
    const bad = fake(['no json here']);
    const result = await pixelTurn(startConversation(8), 'hi', bad);
    expect(result.calls).toBe(2);
    expect(result.reply).toBe(FALLBACK_REPLY);
    expect(result.state.draft).toEqual(startConversation(8).draft);
    expect(result.state.safetyEvents[0]!.kind).toBe('model-error');

    const badPatch = fake([
      answer({
        reply: 'Ooh, fun!',
        patch: [{ op: 'replace', path: '/core/nope/value', value: 1 }],
      }),
    ]);
    const kept = await pixelTurn(startConversation(8), 'hi', badPatch);
    // A rejected answer's reply isn't shown: it may claim changes that didn't happen.
    expect(kept.reply).toBe(FALLBACK_REPLY);
    expect(kept.state.draft.core).toEqual({});
  });

  it('blocks readiness while an unsupported idea is unresolved', async () => {
    const model = fake([
      answer({
        reply: "Online play isn't possible yet. Want a robot buddy instead?",
        patch: [
          { op: 'replace', path: '/core', value: fullSpec.core },
          { op: 'replace', path: '/flavor', value: fullSpec.flavor },
        ],
        unsupported: ['playing online with friends'],
      }),
    ]);
    const result = await pixelTurn(startConversation(11), 'and my friends can join online', model);
    expect(result.readiness.ready).toBe(false);
    expect(result.readiness.unbuildable).toEqual(['Not possible yet: playing online with friends']);
  });
});

describe('the look the kid asks for in chat', () => {
  const ok = answer({ reply: 'Cool!', patch: [], safety: 'ok' });

  it('is kept on the plan as a note in code, whatever the model wrote down', async () => {
    const first = await pixelTurn(
      startConversation(7),
      'a cat game with a black background',
      fake([ok]),
    );
    expect(first.state.draft.notes).toEqual([
      { value: 'Look: black sky', source: 'kid', locked: false },
    ]);
    // A later message adds to it; a new sky color replaces the old one; one note.
    const second = await pixelTurn(first.state, 'make it night', fake([ok]));
    expect(second.state.draft.notes.map((n) => n.value)).toEqual(['Look: black sky, at night']);
    const third = await pixelTurn(second.state, 'no wait, a pink sky', fake([ok]));
    expect(third.state.draft.notes.map((n) => n.value)).toEqual(['Look: pink sky, at night']);
  });

  it('is not kept from a message Pixel turned away, nor from one with no look words', async () => {
    const refused = await pixelTurn(
      startConversation(9),
      'a black sky and something scary',
      fake([answer({ reply: "Let's pick something else!", patch: [], safety: 'refuse' })]),
    );
    expect(refused.state.draft.notes).toEqual([]);
    expect(withLookNote(EMPTY_DRAFT, 'a black cat')).toBe(EMPTY_DRAFT);
  });
});
