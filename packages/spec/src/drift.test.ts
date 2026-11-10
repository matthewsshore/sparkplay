import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { classifyEdit, DRIFT_NEW_GAME, specChanges, specDrift } from './drift.js';
import { GameSpecSchema, type GameSpec } from './game-spec.js';

const launch: GameSpec = GameSpecSchema.parse(
  JSON.parse(readFileSync(join(import.meta.dirname, '../examples/dragon-star-dash.json'), 'utf8')),
);
const edit = (f: (s: GameSpec) => void): GameSpec => {
  const s = structuredClone(launch);
  f(s);
  return GameSpecSchema.parse(s);
};
const kid = <T>(value: T) => ({ value, source: 'kid' as const, locked: false });

describe('specChanges', () => {
  it('finds nothing in an unchanged spec', () => {
    expect(specChanges(launch, launch)).toEqual([]);
    expect(specDrift(launch, launch)).toBe(0);
  });

  it('ignores the order fields are written in', () => {
    const reordered = edit((s) => {
      const win = s.core.win.value as Record<string, unknown>;
      s.core.win.value = Object.fromEntries(
        Object.entries(win).reverse(),
      ) as typeof s.core.win.value;
    });
    expect(specChanges(launch, reordered)).toEqual([]);
  });

  it('treats tweaks as minor', () => {
    const s = edit((s) => {
      s.core.hero.look = kid('green with big wings');
      s.flavor.music = kid('spooky');
      if (s.core.lose.value.type === 'lives') s.core.lose.value.lives = 5;
      if (s.core.win.value.type === 'collect') s.core.win.value.count = 30;
    });
    const changes = specChanges(launch, s);
    expect(changes.map((c) => [c.path, c.category])).toEqual([
      ['core.win', 'minor'],
      ['core.lose', 'minor'],
      ['core.hero.look', 'minor'],
      ['flavor.music', 'minor'],
    ]);
  });

  it('treats new things that use existing mechanics as extensions', () => {
    const s = edit((s) => {
      s.flavor.enemies = kid([{ name: 'owl', behavior: 'patrol' as const }]);
      s.flavor.levels = kid({ count: 3 });
    });
    expect(specChanges(launch, s).map((c) => [c.path, c.category])).toEqual([
      ['flavor.enemies', 'extension'],
      ['flavor.levels', 'extension'],
    ]);
    expect(specChanges(launch, s)[0]!.description).toBe('enemies: added owl');
  });

  it('treats changes to the locked core as a new game', () => {
    const s = edit((s) => {
      s.core.movement.value = 'platformer';
      s.core.win.value = { type: 'survive', seconds: 60 };
    });
    expect(specChanges(launch, s).map((c) => [c.path, c.category])).toEqual([
      ['core.movement', 'new-game'],
      ['core.win', 'new-game'],
    ]);
    expect(specDrift(launch, s)).toBe(1);
  });
});

describe('classifyEdit', () => {
  it('classifies one edit by its biggest change', () => {
    const minor = edit((s) => (s.flavor.artStyle = kid('pixel art')));
    expect(classifyEdit(launch, launch, minor)).toMatchObject({
      category: 'minor',
      reasons: ['artStyle: bright cartoon -> pixel art'],
    });
    const ext = edit((s) => {
      s.flavor.artStyle = kid('pixel art');
      s.flavor.powerUps = kid([{ name: 'comet', effect: 'speed' as const }]);
    });
    expect(classifyEdit(launch, launch, ext).category).toBe('extension');
    const big = edit((s) => (s.core.controls.value = 'tilt'));
    expect(classifyEdit(launch, launch, big)).toMatchObject({
      category: 'new-game',
      reasons: ['controls: tap -> tilt'],
    });
  });

  it('measures drift against the launch spec, so small edits cannot add up to a new game', () => {
    // Each step on its own is minor, but together they replace the whole world.
    const step1 = edit((s) => (s.flavor.setting = kid('under the sea')));
    const step2 = edit((s) => {
      s.flavor.setting = kid('under the sea');
      s.flavor.artStyle = kid('watercolor');
      s.core.hero.look = kid('a blue fish shape');
    });
    const step3 = edit((s) => {
      Object.assign(s, structuredClone(step2));
      s.flavor.collectibles = kid([{ name: 'pearl', points: 1 }]);
      s.flavor.hazards = kid([{ name: 'jellyfish' }]);
      s.core.hero.name = kid('Bubbles');
    });
    expect(classifyEdit(launch, launch, step1).category).toBe('minor');
    expect(classifyEdit(launch, step1, step2).category).toBe('minor');
    const last = classifyEdit(launch, step2, step3);
    expect(last.drift).toBeGreaterThanOrEqual(DRIFT_NEW_GAME);
    expect(last.category).toBe('new-game');
    expect(last.reasons[0]).toMatch(/Too different from the launched game/);
    // The same last step against a fresh launch is only minor.
    expect(classifyEdit(step2, step2, step3).category).toBe('minor');
  });

  it('says when nothing changes', () => {
    expect(classifyEdit(launch, launch, launch)).toMatchObject({
      category: 'minor',
      drift: 0,
      reasons: ['Nothing in the spec changes.'],
    });
  });
});
