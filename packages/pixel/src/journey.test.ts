import { describe, expect, it } from 'vitest';
import type { GameSpecDraft } from '@sparkplay/spec';
import { guidedStep, withGuided, withPicture } from './guided.js';
import { checkReadiness } from './readiness.js';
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
      'What should it look like: Cartoon, Toys and clay, Blocks, or flat like a drawing?',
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

describe('a flat game ("Flat, like a drawing")', () => {
  const flatTap = { style: { pick: ['flat'] } };

  it('is the last card on the look step, with its own picture', () => {
    const cards = guidedStep('style', 9, {}).cards;
    expect(cards.at(-1)).toEqual({
      id: 'flat',
      label: 'Flat, like a drawing',
      picture: 'style:flat',
    });
  });

  it('makes the game flat (2D), and the other looks keep it 3D', () => {
    const flat = withGuided(robot(), flatTap, 9);
    expect(flat.flavor.view).toEqual(kid('2d'));
    expect(flat.flavor.artStyle).toEqual(kid('flat'));
    const cartoon = withGuided(flat, { style: { pick: ['cartoon'] } }, 9);
    expect(cartoon.flavor.view?.value).toBe('3d');
    expect(withGuided(robot(), { style: { pick: ['toy'] } }, 9).flavor.view?.value).toBe('3d');
  });

  it('is seen from above like a map when it walks around (behind the hero needs 3D)', () => {
    // Walking around picked on a card, then flat.
    const tapped = { kind: { pick: ['explore'] }, ...flatTap };
    const walker = withGuided(empty(), tapped, 9);
    expect(walker.flavor.camera?.value).toBe('above');
    // Walking around in the kid's own words.
    expect(withGuided(robot(), flatTap, 9).flavor.camera?.value).toBe('above');
    // A jumping game stays side-on.
    const jumper = withGuided(empty(), { kind: { pick: ['jump'] }, ...flatTap }, 9);
    expect(jumper.flavor.camera?.value).toBe('side');
    // Back to a 3D look: behind the hero again.
    const back = withGuided(walker, { ...tapped, style: { pick: ['blocky'] } }, 9);
    expect(back.flavor.camera?.value).toBe('behind');
    expect(back.flavor.view?.value).toBe('3d');
  });

  it('is ready to build once every step is answered', () => {
    const answers = withPicture(withPicture(flatTap, 'hero', 'robot-2'), 'place', 'candy-1');
    const plan = withGuided(robot(), answers, 9);
    expect(nextJourneyStep(plan, answers)).toBeNull();
    const readiness = checkReadiness(plan, [], answers);
    expect(readiness.unbuildable).toEqual([]);
    expect(readiness.ready).toBe(true);
  });

  it('a kid who asked for a flat game in their own words is not asked the look again', () => {
    const said = { ...robot(), flavor: { ...robot().flavor, view: kid('2d' as const) } };
    expect(nextJourneyStep(said)?.id).toBe('hero');
    const filled = withJourneyDefaults(said);
    expect(filled.flavor.view?.value).toBe('2d');
    expect(filled.flavor.camera?.value).toBe('above');
    // Pixel's own guess of a flat look still asks.
    const guessed = { ...robot(), flavor: { ...robot().flavor, view: assumed('2d' as const) } };
    expect(nextJourneyStep(guessed)?.id).toBe('style');
  });
});
