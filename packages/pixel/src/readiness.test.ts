import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameSpecSchema, type GameSpecDraft } from '@sparkplay/spec';
import type { GuidedAnswers } from './guided.js';
import { assumptions, checkReadiness, plain } from './readiness.js';

const full = GameSpecSchema.parse(
  JSON.parse(
    readFileSync(join(import.meta.dirname, '../../spec/examples/dragon-star-dash.json'), 'utf8'),
  ),
);
const draft = (f: (d: GameSpecDraft) => void = () => {}): GameSpecDraft => {
  const d = structuredClone(full) as GameSpecDraft;
  f(d);
  return d;
};
const kid = <T>(value: T) => ({ value, source: 'kid' as const, locked: false });

/** The steps a kid answers with a tap or a picked picture (the example spec has the rest). */
const picked: GuidedAnswers = {
  style: { pick: ['cartoon'] },
  hero: { text: 'a dragon', picture: 'hero-1' },
  place: { text: 'the clouds', picture: 'world-2' },
};

describe('checkReadiness', () => {
  it('is ready for a complete, consistent spec', () => {
    expect(checkReadiness(draft(), [], picked)).toEqual({
      ready: true,
      missing: [],
      contradictions: [],
      unbuildable: [],
    });
  });

  it("asks the journey's steps first, in order, as plain questions", () => {
    const r = checkReadiness({ specVersion: 1, core: {}, flavor: {}, notes: [] });
    expect(r.ready).toBe(false);
    expect(r.missing.map((m) => m.field)).toEqual([
      'journey.kind',
      'journey.style',
      'journey.goal',
      'journey.hero',
      'journey.place',
      'journey.extras',
    ]);
    expect(r.missing[0]!.question).toMatch(/jumping, running, flying or exploring/);
    expect(r.missing[1]!.question).toMatch(
      /Cartoon, Toys and clay, Blocks, or flat like a drawing/,
    );
  });

  it('who you are and the world only count from a picture, never words alone', () => {
    // The example spec names a dragon and the clouds (the kid's words), but nothing is picked.
    const words = checkReadiness(draft(), [], { style: { pick: ['cartoon'] } });
    expect(words.missing.map((m) => m.field)).toEqual(['journey.hero', 'journey.place']);
    // A ready card tapped counts as a picture.
    const cards = checkReadiness(draft(), [], {
      style: { pick: ['cartoon'] },
      hero: { pick: ['fox'] },
      place: { pick: ['sky'] },
    });
    expect(cards.ready).toBe(true);
  });

  it('asks for core fields only once the journey is answered', () => {
    const r = checkReadiness(
      draft((d) => delete d.core.goal),
      [],
      picked,
    );
    expect(r.missing.map((m) => m.field)).toEqual(['core.goal']);
  });

  it('checks the camera fits the movement', () => {
    const behind = checkReadiness(
      draft((d) => (d.flavor.camera = kid('behind' as const))),
      [],
      picked,
    );
    expect(behind.unbuildable).toEqual([
      "Seen behind the hero, the hero can't use flying movement (try top-down, tap-to-move).",
    ]);
    const flat = checkReadiness(
      draft((d) => {
        d.flavor.camera = kid('behind' as const);
        d.core.movement = kid('top-down' as const);
        d.core.controls = kid('drag' as const);
        d.flavor.view = kid('2d' as const);
      }),
      [],
      picked,
    );
    expect(flat.unbuildable).toEqual(['Behind the hero needs the 3D look (flavor.view 3d).']);
    const above = checkReadiness(
      draft((d) => {
        d.flavor.camera = kid('above' as const);
        d.core.movement = kid('top-down' as const);
        d.core.controls = kid('drag' as const);
        d.flavor.view = kid('2d' as const);
      }),
      [],
      picked,
    );
    expect(above.ready).toBe(true);
  });

  it('finds contradictions', () => {
    const r = checkReadiness(
      draft((d) => {
        d.core.win = kid({ type: 'collect' as const, target: 'moon', count: 10 });
        d.core.lose = kid({ type: 'lives' as const, lives: 3, loseLifeOn: ['shark'] });
      }),
    );
    expect(r.contradictions).toEqual([
      'You win by collecting "moon", but there are no "moon" in the game.',
      'You lose a life to "shark", but that isn\'t an enemy or hazard in the game.',
    ]);
    const survive = checkReadiness(
      draft((d) => {
        d.core.win = kid({ type: 'survive' as const, seconds: 60 });
        d.core.lose = kid({ type: 'none' as const });
      }),
    );
    expect(survive.contradictions[0]).toMatch(/nothing to survive/);
    const defeat = checkReadiness(
      draft((d) => (d.core.win = kid({ type: 'defeat' as const, target: 'owl', count: 3 }))),
    );
    expect(defeat.contradictions[0]).toMatch(/no enemy called "owl"/);
  });

  it("finds what can't be built", () => {
    const r = checkReadiness(
      draft((d) => {
        d.core.movement = kid('auto-runner' as const);
        d.core.controls = kid('tilt' as const);
      }),
      ['the dragon builds a castle'],
    );
    expect(r.unbuildable).toEqual([
      '"tilt" controls don\'t work with auto-runner movement (try tap, swipe, buttons).',
      'Not possible yet: the dragon builds a castle',
    ]);
    expect(r.ready).toBe(false);
  });
});

describe('assumptions', () => {
  it('lists what Pixel filled in, in plain words', () => {
    expect(assumptions(draft())).toEqual([
      "Hero's name: Ember",
      'Controls: tap',
      'Art: bright cartoon',
      'Music: dreamy and bouncy',
      'Difficulty: easy',
    ]);
    expect(plain({ type: 'lives', lives: 3, loseLifeOn: ['storm cloud'] })).toBe(
      '3 lives, lose one to storm cloud',
    );
    expect(plain({ count: 3, progression: 'more clouds' })).toBe('3 levels (more clouds)');
  });
});
