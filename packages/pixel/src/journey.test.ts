import { describe, expect, it } from 'vitest';
import type { GameSpecDraft } from '@sparkplay/spec';
import { withGuided, withPicture } from './guided.js';
import {
  journeyNote,
  journeyStatus,
  matchCard,
  nextJourneyStep,
  withJourneyDefaults,
} from './journey.js';

const kid = <T>(value: T) => ({ value, source: 'kid' as const, locked: false });
const assumed = <T>(value: T) => ({ value, source: 'assumed' as const, locked: false });
const empty = (): GameSpecDraft => ({ specVersion: 1, core: {}, flavor: {}, notes: [] });

/** "I'm a robot exploring a candy land collecting gems, and grumpy clouds try to stop me." */
const robot = (): GameSpecDraft => ({
  specVersion: 1,
  core: {
    hero: { role: kid('a robot') },
    movement: kid('top-down' as const),
    win: kid({ type: 'collect' as const, target: 'gem', count: 10 }),
  },
  flavor: {
    setting: kid('a candy land'),
    collectibles: kid([{ name: 'gem', points: 1 }]),
    enemies: kid([{ name: 'grumpy cloud', behavior: 'chase' as const }]),
  },
  notes: [],
});

describe('the talk-first journey', () => {
  it('asks the steps in order: kind, look, how you win, who you are, world, dangers', () => {
    expect(journeyStatus(empty()).map((s) => s.id)).toEqual([
      'kind',
      'style',
      'goal',
      'hero',
      'place',
      'extras',
    ]);
    expect(nextJourneyStep(empty())?.id).toBe('kind');
  });

  it('a kid who says a lot is only asked what is missing', () => {
    // Kind, how you win and the dangers are answered; the look is asked first.
    expect(nextJourneyStep(robot())?.id).toBe('style');
    const looked = { style: { pick: ['cartoon'] } };
    // Their robot and their candy land are only words: each still needs a picture.
    expect(nextJourneyStep(robot(), looked)).toEqual({
      id: 'hero',
      done: false,
      named: 'a robot',
    });
    const hero = withPicture(looked, 'hero', 'robot-2');
    expect(nextJourneyStep(robot(), hero)).toMatchObject({ id: 'place', named: 'a candy land' });
    expect(nextJourneyStep(robot(), withPicture(hero, 'place', 'candy-1'))).toBeNull();
  });

  it('a hero or world we have opens its card to confirm', () => {
    expect(matchCard('hero', "I'm a cat")).toBe('cat');
    expect(matchCard('hero', 'a sparkly robot')).toBeUndefined();
    expect(matchCard('place', 'under the sea')).toBe('reef');
    const draft = { ...empty(), core: { hero: { role: kid('a little cat') } } };
    expect(journeyStatus(draft).find((s) => s.id === 'hero')).toMatchObject({
      named: 'a little cat',
      card: 'cat',
    });
    // A hero Pixel suggested itself doesn't count as the kid's words.
    const suggested = { ...empty(), core: { hero: { role: assumed('a cat') } } };
    expect(journeyStatus(suggested).find((s) => s.id === 'hero')?.named).toBeUndefined();
  });

  it('tells Pixel to promise pictures for a named hero or world, not to ask again', () => {
    expect(journeyNote({ id: 'style', done: false })).toContain(
      'What should it look like: Cartoon, Toys and clay, or Blocks?',
    );
    expect(journeyNote({ id: 'place', done: false, named: 'a candy land' })).toMatch(
      /tell them you'll draw it.*don't ask them to say it again/,
    );
    expect(journeyNote({ id: 'hero', done: false, named: 'a cat', card: 'cat' })).toMatch(
      /we have a ready one/,
    );
  });

  it('a collect goal tapped on a card waits for how many', () => {
    const goal = (guided: object) =>
      journeyStatus(withGuided(empty(), guided, 9), guided).find((s) => s.id === 'goal')!.done;
    expect(goal({ goal: { pick: ['collect-star'] } })).toBe(false);
    expect(goal({ goal: { pick: ['collect-star'], count: 10 } })).toBe(true);
    expect(goal({ goal: { pick: ['reach-flag'] } })).toBe(true);
  });

  it('friends and dangers: named, picked, or "no dangers"', () => {
    const answered = (draft: GameSpecDraft, guided = {}) =>
      journeyStatus(draft, guided).find((s) => s.id === 'extras')!.done;
    expect(answered(empty())).toBe(false);
    expect(answered(robot())).toBe(true);
    expect(answered(empty(), { extras: { pick: ['none'] } })).toBe(true);
    expect(answered({ ...empty(), core: { lose: kid({ type: 'none' as const }) } })).toBe(true);
    // Still picking (several taps, then "That's it") isn't an answer yet, even though the cards
    // already put the bees in the plan.
    const picking = { extras: { pick: ['bees'], open: true } };
    expect(answered(withGuided(empty(), picking, 9), picking)).toBe(false);
    expect(
      answered(withGuided(empty(), { extras: { pick: ['bees'] } }, 9), {
        extras: { pick: ['bees'] },
      }),
    ).toBe(true);
  });
});

describe('what the kid is never asked', () => {
  it('comes from the kind of game and the dangers', () => {
    const draft = withJourneyDefaults(robot());
    expect(draft.flavor.camera).toEqual(assumed('behind'));
    expect(draft.flavor.view).toEqual(assumed('3d'));
    expect(draft.core.controls).toEqual(assumed('drag'));
    expect(draft.core.lose).toEqual(
      assumed({ type: 'lives', lives: 3, loseLifeOn: ['grumpy cloud'] }),
    );
    expect(draft.core.goal).toEqual(assumed('collect 10 gems'));
    // A jumping game is seen from the side.
    const jump = withJourneyDefaults({
      ...empty(),
      core: { movement: kid('platformer' as const) },
    });
    expect(jump.flavor.camera?.value).toBe('side');
  });

  it("follows a change of kind, but keeps the kid's own choices", () => {
    const walked = withJourneyDefaults(robot());
    const flying = withJourneyDefaults({
      ...walked,
      core: { ...walked.core, movement: kid('flying' as const) },
    });
    expect(flying.flavor.camera?.value).toBe('side');
    expect(flying.core.controls?.value).toBe('tap');
    const theirs = withJourneyDefaults({
      ...robot(),
      core: { ...robot().core, controls: kid('buttons' as const) },
      flavor: { ...robot().flavor, camera: kid('above' as const) },
    });
    expect(theirs.core.controls?.value).toBe('buttons');
    expect(theirs.flavor.camera?.value).toBe('above');
  });

  it('a goal tapped on a card keeps the dangers the kid named', () => {
    const kept = withGuided(robot(), { goal: { pick: ['collect-star'], count: 5 } }, 6);
    expect(kept.flavor.enemies?.value).toEqual([{ name: 'grumpy cloud', behavior: 'chase' }]);
  });
});
