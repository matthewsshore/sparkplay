import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  EXTRAS,
  guidedDraft,
  guidedStep,
  HEROES,
  nextStep,
  stepsFor,
  surprise,
  toggle,
  withGuided,
  withPlaceLook,
  petOf,
  type GuidedAnswers,
} from './guided.js';
import { checkReadiness } from './readiness.js';

const packs = join(import.meta.dirname, '../../../assets/packs');

/** A small seeded random, so surprise tests are repeatable. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('guided cards', () => {
  it('every model picture is a model in the library', () => {
    for (const c of [...HEROES, ...EXTRAS].filter((c) => c.picture.startsWith('model:'))) {
      const [pack, id] = c.picture.slice('model:'.length).split('/') as [string, string];
      const catalog = JSON.parse(readFileSync(join(packs, pack, 'catalog.json'), 'utf8')) as {
        models: { id: string }[];
      };
      expect(
        catalog.models.map((m) => m.id),
        `${c.id}: ${c.picture}`,
      ).toContain(id);
    }
  });

  it('an 8-10 year old taps six cards (five for a side-on game) and gets a plan that is ready', () => {
    let answers: GuidedAnswers = {
      kind: { pick: ['jump'] },
      hero: { pick: ['fox'] },
      place: { pick: ['forest'] },
      goal: { pick: ['collect-star'], count: 10 },
    };
    answers = toggle(toggle(answers, 'extras', 'bees'), 'extras', 'hearts');
    answers = { ...answers, style: { pick: ['toy'] } };
    // The order: kind, (how it's seen), what it looks like, how you win, hero, friends and
    // dangers, place.
    expect(stepsFor(9, answers)).toEqual([
      'kind',
      'style',
      'goal',
      'hero',
      'extras',
      'place',
      'pet',
      'fun',
    ]);
    const { draft, needsPixel } = guidedDraft(answers, 9);
    expect(needsPixel).toEqual([]);
    expect(checkReadiness(draft, [], answers)).toMatchObject({ ready: true });
    expect(draft.core).toMatchObject({
      hero: { role: { value: 'a little fox', source: 'kid' } },
      movement: { value: 'platformer', source: 'kid' },
      win: { value: { type: 'collect', target: 'mushroom', count: 10 } },
      lose: { value: { type: 'lives', lives: 3, loseLifeOn: ['bee'] }, source: 'kid' },
      goal: { value: 'jump on platforms in the forest and collect 10 mushrooms' },
    });
    expect(draft.flavor).toMatchObject({
      camera: { value: 'side', source: 'kid' },
      view: { value: '3d' },
      artStyle: { value: 'toy', source: 'kid' },
      setting: { value: 'a sunny forest', source: 'kid' },
      title: { value: "Fox's Forest Adventure", source: 'assumed' },
      enemies: { value: [{ name: 'bee', behavior: 'patrol' }] },
      powerUps: { value: [{ name: 'heart', effect: 'extra-life' }] },
    });
  });

  it('5-7 year olds answer four steps; friends and dangers are picked for them, gently', () => {
    const answers: GuidedAnswers = {
      kind: { pick: ['run'] },
      hero: { pick: ['bunny'] },
      place: { pick: ['meadow'] },
      goal: { pick: ['collect-star'], count: 5 },
      style: { pick: ['cartoon'] },
    };
    expect(stepsFor(6, answers)).toEqual(['kind', 'style', 'goal', 'hero', 'place', 'pet']);
    expect(guidedStep('goal', 6, answers).counts).toEqual([5, 10]);
    const { draft } = guidedDraft(answers, 6);
    expect(checkReadiness(draft, [], answers).ready).toBe(true);
    // "Collect stars" becomes the meadow's own thing.
    expect(draft.core.win).toMatchObject({
      value: { type: 'collect', target: 'carrot', count: 5 },
    });
    expect(draft.core.lose).toMatchObject({
      value: { type: 'lives', lives: 5 },
      source: 'assumed',
    });
    expect(draft.flavor.enemies).toMatchObject({ value: [{ name: 'bee' }], source: 'assumed' });
    expect(guidedStep('extras', 6, answers).cards.map((c) => c.id)).not.toContain('zombies');
  });

  it('cards fit the answers so far: a space station is walked around, a spaceship flies', () => {
    const walk = guidedStep('place', 9, { kind: { pick: ['explore'] } }).cards.map((c) => c.id);
    expect(walk).toContain('space-station');
    expect(walk).not.toContain('sky');
    expect(
      guidedStep('hero', 9, { kind: { pick: ['jump'] } }).cards.map((c) => c.id),
    ).not.toContain('spaceship');
    // Walking around asks how it's seen, at every age, right after the kind of game.
    expect(stepsFor(9, { kind: { pick: ['explore'] } }).slice(0, 2)).toEqual(['kind', 'view']);
    expect(stepsFor(6, { kind: { pick: ['explore'] } })).toContain('view');
    expect(stepsFor(6, { kind: { pick: ['jump'] } })).not.toContain('view');
    expect(guidedStep('view', 9, { kind: { pick: ['explore'] } }).cards.map((c) => c.id)).toEqual([
      'behind',
      'above',
    ]);
    // How you win comes before the place: one collect card, and the place swaps in its own thing.
    expect(guidedStep('goal', 9, {}).cards.map((c) => c.id)).toEqual([
      'collect-star',
      'reach-flag',
      'survive',
    ]);
    const castle = guidedDraft(
      {
        kind: { pick: ['explore'] },
        goal: { pick: ['collect-star'], count: 5 },
        place: { pick: ['castle'] },
      },
      9,
    ).draft;
    expect(castle.core.win).toMatchObject({ value: { target: 'key' } });
    const sky = guidedDraft(
      {
        kind: { pick: ['fly'] },
        goal: { pick: ['collect-star'], count: 5 },
        place: { pick: ['sky'] },
      },
      9,
    ).draft;
    expect(sky.core.win).toMatchObject({ value: { target: 'star' } });
    // Friends and dangers come before the place, so the place doesn't limit them.
    expect(
      guidedStep('extras', 9, { place: { pick: ['space'] } }).cards.map((c) => c.id),
    ).toContain('crabs');
  });

  it('surviving with no dangers gets something to survive', () => {
    const answers: GuidedAnswers = {
      kind: { pick: ['fly'] },
      style: { pick: ['blocky'] },
      hero: { pick: ['chick'] },
      place: { pick: ['sky'] },
      goal: { pick: ['survive'] },
      extras: { pick: ['none'] },
    };
    const { draft } = guidedDraft(answers, 9);
    expect(checkReadiness(draft, [], answers).ready).toBe(true);
    expect(draft.flavor.hazards?.value).toEqual([{ name: 'spikes' }]);
  });

  it("the kid's own words fill plain fields; structured ones are left for Pixel", () => {
    const { draft, needsPixel } = guidedDraft(
      {
        kind: { text: 'a game where you bounce on clouds' },
        hero: { text: 'a sparkly unicorn' },
        place: { pick: ['sky'] },
        goal: { pick: ['collect-star'], count: 5 },
      },
      9,
    );
    expect(draft.core.hero?.role).toMatchObject({ value: 'a sparkly unicorn', source: 'kid' });
    expect(needsPixel).toEqual(['kind']);
    // The kind of game is still the first thing to ask (Pixel reads the kid's words for it).
    expect(checkReadiness(draft).missing[0]?.field).toBe('journey.kind');
  });

  it('every all-surprise game is ready to build, at every age', () => {
    for (const age of [6, 9, 12]) {
      for (let seed = 1; seed <= 200; seed++) {
        const random = seeded(seed);
        let answers: GuidedAnswers = {};
        for (let i = 0; i < 10; i++) {
          const next = stepsFor(age, answers).find((s) => !answers[s]);
          if (!next) break;
          answers = { ...answers, [next]: surprise(next, age, answers, random) };
        }
        const { draft } = guidedDraft(answers, age);
        expect(checkReadiness(draft, [], answers), JSON.stringify(answers)).toMatchObject({
          ready: true,
        });
      }
    }
  });

  it('friends and dangers: up to three, and "no dangers" stands alone', () => {
    let a: GuidedAnswers = {};
    for (const id of ['spikes', 'saws', 'bombs', 'hearts']) a = toggle(a, 'extras', id);
    expect(a.extras).toEqual({ pick: ['spikes', 'saws', 'bombs'], open: true });
    a = toggle(a, 'extras', 'none');
    expect(a.extras).toEqual({ pick: ['none'], open: true });
    a = toggle(a, 'extras', 'spikes');
    expect(a.extras).toEqual({ pick: ['spikes'], open: true });
    a = toggle(a, 'extras', 'spikes');
    expect(a.extras).toEqual({ pick: [], open: true });
  });

  it('the next step: unanswered, still picking, no longer fitting, or a collect goal without how many', () => {
    let a: GuidedAnswers = {};
    expect(nextStep(9, a)).toBe('kind');
    a = {
      kind: { pick: ['explore'] },
      hero: { pick: ['fox'] },
      place: { pick: ['space-station'] },
    };
    expect(nextStep(9, a)).toBe('view');
    a = { ...a, view: { pick: ['above'] } };
    // What it looks like: picture cards for each art style.
    expect(nextStep(9, a)).toBe('style');
    expect(guidedStep('style', 9, a).cards.map((c) => c.id)).toEqual([
      'cartoon',
      'realistic',
      'toy',
      'storybook',
      'blocky',
    ]);
    a = { ...a, style: { pick: ['realistic'] } };
    expect(nextStep(9, a)).toBe('goal');
    a = { ...a, goal: { pick: ['collect-star'] } };
    expect(nextStep(9, a)).toBe('goal');
    a = { ...a, goal: { pick: ['collect-star'], count: 10 } };
    a = toggle(a, 'extras', 'aliens');
    expect(nextStep(9, a)).toBe('extras');
    a = { ...a, extras: { pick: ['aliens'] } };
    // Then the pet and fun things; fun things take up to two taps, then "That's it".
    expect(nextStep(9, a)).toBe('pet');
    a = { ...a, pet: { pick: ['bunny'] } };
    a = toggle(toggle(a, 'fun', 'catch'), 'fun', 'race');
    expect(nextStep(9, a)).toBe('fun');
    expect(toggle(a, 'fun', 'find')).toBe(a);
    a = { ...a, fun: { pick: ['catch', 'race'] } };
    expect(nextStep(9, a)).toBeNull();
    // Changing to a jumping game rules out the space station.
    expect(nextStep(9, { ...a, kind: { pick: ['jump'] } })).toBe('place');
    // Words count as an answer.
    expect(nextStep(6, { kind: { text: 'bouncing' } })).toBe('view');
  });

  it("the plan takes the cards' fields and keeps what Pixel made of the kid's words", () => {
    const fromPixel = {
      specVersion: 1 as const,
      core: { movement: { value: 'flying' as const, source: 'kid' as const, locked: false } },
      flavor: { title: { value: 'Cloud Hop', source: 'assumed' as const, locked: false } },
      notes: [],
    };
    const answers: GuidedAnswers = {
      kind: { text: 'bounce on clouds' },
      hero: { pick: ['bunny'] },
      place: { pick: ['sky'] },
      goal: { pick: ['collect-star'], count: 5 },
      extras: { pick: ['bees'] },
    };
    const draft = withGuided(fromPixel, answers, 9);
    expect(draft.core.movement?.value).toBe('flying');
    // A title Pixel or the kid gave stays.
    expect(draft.flavor.title?.value).toBe('Cloud Hop');
    expect(draft.core.hero?.role?.value).toBe('a bunny');
    // Bees don't live in the clouds, so they aren't a fitting pick, but a pick is still the kid's.
    const again = withGuided(draft, { ...answers, extras: { pick: ['none'] } }, 9);
    expect(again.flavor.enemies).toBeUndefined();
    expect(again.core.lose?.value).toEqual({ type: 'none' });
  });

  it('the pet and fun things reach the builder, and follow changes', () => {
    const answers: GuidedAnswers = {
      kind: { pick: ['jump'] },
      goal: { pick: ['reach-flag'] },
      hero: { pick: ['fox'] },
      extras: { pick: ['none'] },
      place: { pick: ['reef'] },
      pet: { pick: ['bunny'] },
      fun: { text: 'bouncy clouds' },
    };
    const empty = { specVersion: 1 as const, core: {}, flavor: {}, notes: [] };
    const first = withGuided(empty, answers, 9);
    expect(first.notes.map((n) => n.value)).toEqual([
      'Pet that follows the hero: a bunny',
      'Fun things: bouncy clouds',
    ]);
    const changed = withGuided(first, { ...answers, pet: { pick: ['dog'] } }, 9).notes.map(
      (n) => n.value,
    );
    expect(changed).toContain('Pet that follows the hero: a dog');
    expect(changed).not.toContain('Pet that follows the hero: a bunny');
    // The builder reads the pet back (it's made for the game if no model has it).
    expect(petOf(first.notes)).toBe('a bunny');
    expect(petOf(empty.notes)).toBeUndefined();
  });

  it("a made world's look: its own thing to collect, and its things in the plan", () => {
    const answers: GuidedAnswers = withPlaceLook(
      {
        kind: { pick: ['jump'] },
        goal: { pick: ['collect-star'], count: 10 },
        hero: { pick: ['fox'] },
        extras: { pick: ['none'] },
        place: { text: 'a candy island' },
      },
      { collect: 'gumdrop', things: ['lollipop tree', 'candy castle'] },
    );
    const draft = withGuided({ specVersion: 1, core: {}, flavor: {}, notes: [] }, answers, 9);
    expect(draft.core.win).toMatchObject({
      value: { type: 'collect', target: 'gumdrop', count: 10 },
    });
    expect(draft.notes.map((n) => n.value)).toContain(
      'Things in this world (put them in the level as scenery): lollipop tree, candy castle',
    );
    // A ready place's words aren't changed by a look.
    expect(withPlaceLook({ place: { pick: ['forest'] } }, { collect: 'x', things: [] })).toEqual({
      place: { pick: ['forest'] },
    });
  });
});
