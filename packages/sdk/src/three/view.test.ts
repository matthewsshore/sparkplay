import { describe, expect, it } from 'vitest';
import {
  ledge,
  ledgeThickness,
  LEDGE_THICKNESS,
  riggedHeight,
  SHINE_BOB,
  shineBob,
} from './view.js';

describe('rigged models (people and generated creatures)', () => {
  it('are drawn as tall as their box: its height side-on, its larger side on the floor', () => {
    const wide = { width: 60, height: 30 };
    expect(riggedHeight(wide, false)).toBe(30);
    expect(riggedHeight(wide, true)).toBe(60);
  });
});

describe('jump-through platforms', () => {
  it('are drawn as thin ledges; solid blocks stay blocks', () => {
    expect(ledge({ behaviors: [{ type: 'solid', oneWay: true }] })).toBe(true);
    expect(ledge({ behaviors: [{ type: 'solid' }] })).toBe(false);
    expect(ledgeThickness(64)).toBe(LEDGE_THICKNESS);
    expect(ledgeThickness(8)).toBe(8);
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
