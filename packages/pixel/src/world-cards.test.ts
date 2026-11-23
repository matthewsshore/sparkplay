import { loadLibrary, pickArt } from '@sparkplay/coder-agent';
import { validateWorld } from '@sparkplay/spec';
import { describe, expect, it } from 'vitest';
import {
  cardFromWords,
  MAX_FUN,
  SECRET_PLACES,
  WORLD_HOMES,
  WORLD_PETS,
  WORLD_PLACES,
  WORLD_YOU,
  worldCardThings,
  worldFromAnswers,
  worldNextStep,
  worldStep,
  worldStepsFor,
  worldSurprise,
  worldToggle,
  type WorldAnswers,
  type WorldStepId,
} from './world-cards.js';

const steps: WorldStepId[] = ['world', 'you', 'pet', 'home', 'collect', 'secret', 'fun'];

/** A small seeded random (so the sweep is the same every run). */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

describe('world cards', () => {
  it('asks the youngest four steps, and everyone else seven', () => {
    expect(worldStepsFor(6)).toEqual(['world', 'you', 'pet', 'home']);
    expect(worldStepsFor(9)).toEqual(steps);
  });

  it('shows each step with its question and cards', () => {
    for (const id of steps) {
      const view = worldStep(id);
      expect(view.question.length).toBeGreaterThan(5);
      expect(view.cards.length).toBeGreaterThanOrEqual(3);
      for (const c of view.cards) expect(c.picture).toMatch(/^(model|icon):/);
    }
    expect(worldStep('fun').pickUpTo).toBe(MAX_FUN);
    expect(worldStep('pet').pickUpTo).toBe(1);
  });

  it('moves to the next step as cards are tapped; fun things wait for "That\'s it"', () => {
    let a: WorldAnswers = {};
    expect(worldNextStep(9, a)).toBe('world');
    a = worldToggle(a, 'world', 'reef');
    expect(worldNextStep(9, a)).toBe('you');
    for (const id of ['you', 'pet', 'home', 'collect', 'secret'] as const)
      a = worldToggle(a, id, worldStep(id).cards[0]!.id);
    expect(worldNextStep(9, a)).toBe('fun');
    a = worldToggle(a, 'fun', 'catch');
    a = worldToggle(a, 'fun', 'race');
    expect(worldToggle(a, 'fun', 'find')).toEqual(a); // two at most
    expect(worldNextStep(9, a)).toBe('fun'); // still open
    a = { ...a, fun: { pick: ['catch', 'race'] } };
    expect(worldNextStep(9, a)).toBeNull();
    expect(
      worldNextStep(6, {
        world: { pick: ['town'] },
        you: { pick: ['boy'] },
        pet: { pick: ['cat'] },
        home: { pick: ['tower'] },
      }),
    ).toBeNull();
  });

  it('surprises with a card that exists', () => {
    for (const id of steps) {
      const answer = worldSurprise(id, random(3));
      expect('pick' in answer && answer.pick.length).toBeGreaterThan(0);
    }
  });

  it("finds the card in a kid's own words, or none", () => {
    expect(cardFromWords('pet', 'a fluffy bunny')).toBe('bunny');
    expect(cardFromWords('pet', 'dragons!')).toBe('dragon');
    expect(cardFromWords('world', 'under the sea please')).toBe('reef');
    expect(cardFromWords('pet', 'a velociraptor')).toBeUndefined();
  });

  it('makes a world that fits the format from any answers', () => {
    for (let i = 0; i < 300; i++) {
      const r = random(i + 1);
      const answers: WorldAnswers = {};
      for (const id of steps) answers[id] = worldSurprise(id, r);
      const world = worldFromAnswers(answers, i % 2 ? 'Mia' : undefined);
      const result = validateWorld(world);
      expect(result.ok ? [] : result.errors).toEqual([]);
    }
  });

  it('uses every card at least once, and words, and nothing at all', () => {
    for (const p of WORLD_PLACES)
      expect(worldFromAnswers({ world: { pick: [p.id] } }).lands[0]!.ground).toBe(p.ground);
    for (const s of SECRET_PLACES)
      expect(
        worldFromAnswers({ world: { pick: ['town'] }, secret: { pick: [s.id] } }).lands,
      ).toHaveLength(2);
    for (const y of WORLD_YOU)
      expect(worldFromAnswers({ you: { pick: [y.id] } }).player).toBe(y.thing);
    for (const p of WORLD_PETS)
      expect(worldFromAnswers({ pet: { pick: [p.id] } }).pets.starters[0]).toBe(
        p.thing.replace(/ /g, '-'),
      );
    for (const h of WORLD_HOMES)
      expect(worldFromAnswers({ home: { pick: [h.id] } }).homes.kinds[0]!.looks).toEqual([h.thing]);
    expect(worldFromAnswers({ pet: { text: 'my unicorn' } }).pets.starters[0]).toBe('unicorn');
    expect(validateWorld(worldFromAnswers({})).ok).toBe(true);
  });

  it("names the world after the kid's place, with their name when given", () => {
    expect(worldFromAnswers({ world: { pick: ['reef'] } }).title).toBe('Under The Sea');
    expect(worldFromAnswers({ world: { pick: ['reef'] } }, 'Mia').title).toBe(
      "Mia's Under the sea",
    );
  });

  it('never makes the secret land the same as the first', () => {
    const w = worldFromAnswers({ world: { pick: ['reef'] }, secret: { pick: ['lagoon'] } });
    expect(w.lands[1]!.sky === w.lands[0]!.sky && w.lands[1]!.ground === w.lands[0]!.ground).toBe(
      false,
    );
  });

  it('offers only things the world player can draw with real art', () => {
    const library = loadLibrary();
    const missing = worldCardThings().filter((t) => !pickArt(t, library));
    expect(missing).toEqual([]);
  });
});
