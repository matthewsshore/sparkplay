import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameSpecSchema, type GameSpecDraft } from '@sparkplay/spec';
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

describe('checkReadiness', () => {
  it('is ready for a complete, consistent spec', () => {
    expect(checkReadiness(draft())).toEqual({
      ready: true,
      missing: [],
      contradictions: [],
      unbuildable: [],
    });
  });

  it('asks for missing core fields as plain questions', () => {
    const r = checkReadiness({ specVersion: 1, core: {}, flavor: {}, notes: [] });
    expect(r.ready).toBe(false);
    expect(r.missing.map((m) => m.field)).toEqual([
      'core.hero.role',
      'core.goal',
      'core.movement',
      'core.controls',
      'core.win',
      'core.lose',
      'flavor.setting',
      'flavor.camera',
    ]);
    expect(r.missing[2]!.question).toMatch(/fly, jump/);
    expect(r.missing[6]!.question).toMatch(/Where does your game happen.*space station/);
    expect(r.missing[7]!.question).toMatch(/behind the hero.*from the side.*from above/);
  });

  it('asks where the game happens', () => {
    const r = checkReadiness(draft((d) => delete d.flavor.setting));
    expect(r.ready).toBe(false);
    expect(r.missing.map((m) => m.field)).toEqual(['flavor.setting']);
    // A place Pixel filled in itself doesn't count: the kid picks the world.
    const assumed = checkReadiness(
      draft((d) => (d.flavor.setting = { value: 'a forest', source: 'assumed', locked: false })),
    );
    expect(assumed.missing.map((m) => m.field)).toEqual(['flavor.setting']);
  });

  it('asks where the game is seen from, and checks the movement fits', () => {
    const noCamera = checkReadiness(draft((d) => delete d.flavor.camera));
    expect(noCamera.ready).toBe(false);
    expect(noCamera.missing.map((m) => m.field)).toEqual(['flavor.camera']);
    const behind = checkReadiness(draft((d) => (d.flavor.camera = kid('behind' as const))));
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
    );
    expect(flat.unbuildable).toEqual(['Behind the hero needs the 3D look (flavor.view 3d).']);
    const above = checkReadiness(
      draft((d) => {
        d.flavor.camera = kid('above' as const);
        d.core.movement = kid('top-down' as const);
        d.core.controls = kid('drag' as const);
        d.flavor.view = kid('2d' as const);
      }),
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
