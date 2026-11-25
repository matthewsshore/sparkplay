import { describe, expect, it } from 'vitest';
import { needsTurning } from './turn-card.js';

describe('the "turn your phone sideways" card', () => {
  const wide = { width: 1280, height: 720 };
  it('shows for a landscape game on a phone held upright', () => {
    expect(needsTurning(wide, { width: 390, height: 844, touch: true })).toBe(true);
  });
  it('not once the phone is turned, on a computer, or for a tall game', () => {
    expect(needsTurning(wide, { width: 844, height: 390, touch: true })).toBe(false);
    expect(needsTurning(wide, { width: 900, height: 1200, touch: false })).toBe(false);
    expect(
      needsTurning({ width: 720, height: 1280 }, { width: 390, height: 844, touch: true }),
    ).toBe(false);
  });
});
