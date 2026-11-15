import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FALLBACK_REPLY, pixelTurn, startConversation, type TextModel } from './pixel.js';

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
  it('greets in a tone that fits the age', () => {
    expect(startConversation(6).messages[0]!.text).toMatch(/Who should be the hero\?/);
    expect(startConversation(12).messages[0]!.text).toMatch(/What's the idea\?/);
  });

  it("hints at games that build well, and that big games can't be copied", () => {
    expect(startConversation(6).messages[0]!.text).toMatch(/animals/);
    expect(startConversation(9).messages[0]!.text).toMatch(/can't copy games like Minecraft/);
    expect(startConversation(12).messages[0]!.text).toMatch(/new game in that style/);
    for (const age of [6, 9])
      for (const choice of startConversation(age).messages[0]!.choices ?? [])
        expect(choice.length).toBeLessThanOrEqual(40);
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
    expect(result.readiness.missing.map((m) => m.field)).toEqual([
      'core.goal',
      'core.controls',
      'core.win',
      'core.lose',
      'flavor.setting',
      'flavor.camera',
    ]);
    expect(result.state.messages.map((m) => m.from)).toEqual(['pixel', 'kid', 'pixel']);
    expect(result.spec).toBeUndefined();
    // The model saw the age tone, the draft and what's still missing.
    const request = model.requests[0]!;
    expect(request.system).toContain('The kid is 5-7');
    expect(request.messages.at(-1)!.content).toContain('missing core.hero.role');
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
    const result = await pixelTurn(startConversation(9), 'yes all of that', model);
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
