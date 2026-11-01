import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GAME_SPEC_VERSION,
  GameSpecSchema,
  missingCoreFields,
  validateGameSpec,
  validateGameSpecDraft,
  type GameSpec,
} from './game-spec.js';

const examplesDir = join(import.meta.dirname, '..', 'examples');
const exampleFiles = readdirSync(examplesDir).filter((f) => f.endsWith('.json'));

function loadExample(file: string): unknown {
  return JSON.parse(readFileSync(join(examplesDir, file), 'utf8'));
}

/** A fresh, valid spec to mutate in tests. */
function dragon(): GameSpec {
  return GameSpecSchema.parse(loadExample('dragon-star-dash.json'));
}

describe('example specs', () => {
  it('has the three examples', () => {
    expect(exampleFiles.sort()).toEqual([
      'cat-vs-broccoli.json',
      'dragon-star-dash.json',
      'jelly-jump.json',
    ]);
  });

  it.each(exampleFiles)('%s is a valid, complete spec', (file) => {
    const result = validateGameSpec(loadExample(file));
    if (!result.ok) throw new Error(result.errors.join('\n'));
    expect(result.value.specVersion).toBe(GAME_SPEC_VERSION);
    expect(missingCoreFields(result.value)).toEqual([]);
  });
});

describe('GameSpecSchema', () => {
  it('requires source and locked on every field', () => {
    const spec = dragon() as unknown as { core: { goal: Record<string, unknown> } };
    delete spec.core.goal.source;
    delete spec.core.goal.locked;
    const result = validateGameSpec(spec);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.startsWith('core.goal.source:'))).toBe(true);
    expect(result.errors.some((e) => e.startsWith('core.goal.locked:'))).toBe(true);
  });

  it('rejects an unknown source', () => {
    const spec = dragon() as unknown as { core: { goal: { source: string } } };
    spec.core.goal.source = 'parent';
    expect(validateGameSpec(spec).ok).toBe(false);
  });

  it('rejects a different spec version', () => {
    expect(validateGameSpec({ ...dragon(), specVersion: 2 }).ok).toBe(false);
  });

  it('rejects unknown keys so typos are caught', () => {
    const spec = { ...dragon(), flavour: {} };
    const result = validateGameSpec(spec);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join('\n')).toMatch(/flavour/);
  });

  it('requires every core field in a complete spec', () => {
    const spec = dragon() as unknown as { core: Record<string, unknown> };
    delete spec.core.win;
    const result = validateGameSpec(spec);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toMatch(/^core\.win:/);
  });

  it('rejects an unknown win condition type', () => {
    const spec = dragon() as unknown as { core: { win: { value: unknown } } };
    spec.core.win.value = { type: 'dance', count: 3 };
    expect(validateGameSpec(spec).ok).toBe(false);
  });

  it('rejects a movement style that has no SDK block', () => {
    const spec = dragon() as unknown as { core: { movement: { value: string } } };
    spec.core.movement.value = 'swimming';
    expect(validateGameSpec(spec).ok).toBe(false);
  });

  it('gives readable errors with the path to the bad value', () => {
    const spec = dragon() as unknown as { core: { win: { value: { count: number } } } };
    spec.core.win.value.count = 0;
    const result = validateGameSpec(spec);
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.errors).toEqual([expect.stringMatching(/^core\.win\.value\.count: /)]);
  });

  it('limits text length', () => {
    const spec = dragon();
    spec.notes.push({ value: 'x'.repeat(301), source: 'kid', locked: false });
    expect(validateGameSpec(spec).ok).toBe(false);
  });

  it('trims text and rejects blank strings', () => {
    const spec = dragon();
    spec.core.goal.value = '   ';
    expect(validateGameSpec(spec).ok).toBe(false);
  });

  it('allows a game with no way to lose', () => {
    const spec = dragon();
    spec.core.lose = { value: { type: 'none' }, source: 'assumed', locked: false };
    expect(validateGameSpec(spec).ok).toBe(true);
  });
});

describe('drafts', () => {
  const emptyDraft = { specVersion: 1, core: {}, flavor: {}, notes: [] };

  it('accepts a draft with no core fields yet', () => {
    const result = validateGameSpecDraft(emptyDraft);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(missingCoreFields(result.value)).toEqual([
        'core.hero.role',
        'core.goal',
        'core.movement',
        'core.controls',
        'core.win',
        'core.lose',
      ]);
    }
  });

  it('lists only the core fields still missing', () => {
    const draft = {
      ...emptyDraft,
      core: {
        hero: { name: { value: 'Ember', source: 'kid', locked: false } },
        movement: { value: 'flying', source: 'kid', locked: false },
      },
    };
    const result = validateGameSpecDraft(draft);
    expect(result.ok).toBe(true);
    if (result.ok) expect(missingCoreFields(result.value)).toContain('core.hero.role');
    if (result.ok) expect(missingCoreFields(result.value)).not.toContain('core.movement');
  });

  it('still validates the fields a draft does have', () => {
    const draft = {
      ...emptyDraft,
      core: { movement: { value: 'swimming', source: 'kid', locked: false } },
    };
    expect(validateGameSpecDraft(draft).ok).toBe(false);
  });

  it('is not accepted as a complete spec', () => {
    expect(validateGameSpec(emptyDraft).ok).toBe(false);
  });
});
