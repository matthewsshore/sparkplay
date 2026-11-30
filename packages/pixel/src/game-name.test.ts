import { describe, expect, it } from 'vitest';
import { checkGameName, GAME_NAME_MAX, gameNameIdeas } from './game-name.js';
import type { TextModel } from './pixel.js';

const answering = (text: string) => {
  const seen: string[] = [];
  const model: TextModel = {
    generate: (request) => {
      seen.push(request.messages[0]!.content);
      return Promise.resolve({ text });
    },
  };
  return { model, seen };
};

describe('checkGameName', () => {
  it("keeps a kind name, trimmed, when the check says it's fine", async () => {
    const { model, seen } = answering('{"ok": true}');
    expect(await checkGameName(model, '  Bubble Dragon Dash ')).toEqual({
      ok: true,
      name: 'Bubble Dragon Dash',
    });
    expect(seen).toEqual(['Bubble Dragon Dash']);
  });

  it('turns down what the check turns down, and plays safe when the answer is unclear', async () => {
    expect(await checkGameName(answering('{"ok": false}').model, 'Rude name')).toEqual({
      ok: false,
      name: '',
    });
    expect((await checkGameName(answering('I am not sure').model, 'Hmm')).ok).toBe(false);
  });

  it('turns down a name with personal details without asking the model', async () => {
    const { model, seen } = answering('{"ok": true}');
    expect((await checkGameName(model, 'Sam Jones at Lincoln Elementary')).ok).toBe(false);
    expect((await checkGameName(model, '   ')).ok).toBe(false);
    expect(seen).toEqual([]);
  });
});

describe('gameNameIdeas', () => {
  it("offers Pixel's title, then names from the hero, place and thing to collect", () => {
    expect(
      gameNameIdeas({
        title: 'Star Dragon',
        hero: 'a little dragon who flies',
        place: 'candy hills',
        collect: 'star',
      }),
    ).toEqual(['Star Dragon', 'The Little Dragon of the Candy Hills', 'Little Dragon Adventure']);
  });

  it("uses a place card's own words when there are some", () => {
    expect(
      gameNameIdeas({ hero: 'a little fox', placeIn: 'in the forest', place: 'Forest' }),
    ).toEqual(['Little Fox in the Forest', 'Little Fox Adventure']);
    expect(gameNameIdeas({ hero: 'a bunny', placeIn: 'under the sea', collect: 'pearl' })).toEqual([
      'Bunny Under the Sea',
      'Bunny Adventure',
      'The Great Pearl Hunt',
    ]);
  });

  it('skips missing or long words, never repeats, and keeps every name short enough', () => {
    const ideas = gameNameIdeas({
      hero: 'a fox',
      place: 'an enchanted sparkly rainbow forest',
      collect: 'gem',
    });
    expect(ideas).toEqual(['Fox Adventure', 'The Great Gem Hunt']);
    expect(gameNameIdeas({})).toEqual([]);
    for (const idea of gameNameIdeas({
      title: 'x'.repeat(41),
      hero: 'enormous sparkly sea dragon',
    }))
      expect(idea.length).toBeLessThanOrEqual(GAME_NAME_MAX);
  });
});
