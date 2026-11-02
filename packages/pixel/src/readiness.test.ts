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
    ]);
    expect(r.missing[2]!.question).toMatch(/fly, jump/);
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
      'Place: a starry night sky above sleepy hills',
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
