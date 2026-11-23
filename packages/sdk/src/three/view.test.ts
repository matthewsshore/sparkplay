import { describe, expect, it } from 'vitest';
import { MODEL_BOOST, modelBoost, riggedHeight, SHINE_BOB, shineBob } from './view.js';

describe('3D model size', () => {
  it('draws characters and items bigger than their box, never terrain', () => {
    expect(modelBoost('hero', true)).toBe(1.5);
    expect(modelBoost('enemy', true)).toBe(1.5);
    expect(modelBoost('collectible', true)).toBeGreaterThan(1);
    expect(modelBoost('hazard', true)).toBeGreaterThan(1);
    expect(modelBoost('terrain', true)).toBe(1);
  });

  it('leaves placeholder shapes the size of their box', () => {
    for (const kind of Object.keys(MODEL_BOOST)) expect(modelBoost(kind, false)).toBe(1);
  });

  it('stays modest, so a drawing never hides what it really touches', () => {
    for (const boost of Object.values(MODEL_BOOST)) expect(boost).toBeLessThanOrEqual(1.5);
  });
});

describe('rigged models (people and generated creatures)', () => {
  it('draws people taller than their box, creatures as tall as other models of their kind', () => {
    const box = { width: 40, height: 40 };
    expect(riggedHeight(box, false, true, 'hero')).toBeCloseTo(64);
    expect(riggedHeight(box, false, false, 'hero')).toBeCloseTo(40 * MODEL_BOOST.hero!);
    expect(riggedHeight(box, false, false, 'enemy')).toBeCloseTo(40 * MODEL_BOOST.enemy!);
  });

  it("sizes by the box's height side-on, and by its larger side on the floor", () => {
    const wide = { width: 60, height: 30 };
    expect(riggedHeight(wide, false, false, 'hero')).toBeCloseTo(30 * MODEL_BOOST.hero!);
    expect(riggedHeight(wide, true, false, 'hero')).toBeCloseTo(60 * MODEL_BOOST.hero!);
  });
});

describe('collectibles shine', () => {
  it('bob gently, each in its own phase, never past a small share of their height', () => {
    const lifts = Array.from({ length: 120 }, (_, i) => shineBob(i / 30, 1, 40));
    expect(Math.max(...lifts.map(Math.abs))).toBeLessThanOrEqual(40 * SHINE_BOB + 1e-9);
    expect(Math.max(...lifts) - Math.min(...lifts)).toBeGreaterThan(40 * SHINE_BOB);
    // Neighbours in a row don't move together.
    expect(shineBob(0, 1, 40)).not.toBeCloseTo(shineBob(0, 2, 40));
  });
});
