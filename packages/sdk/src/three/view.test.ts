import { describe, expect, it } from 'vitest';
import { MODEL_BOOST, modelBoost } from './view.js';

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
