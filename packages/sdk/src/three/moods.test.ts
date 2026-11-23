import { describe, expect, it } from 'vitest';
import { GAME_MOODS } from '@sparkplay/spec';
import { MOOD_LOOKS, mixColor, moodLook, PLAIN_LOOK } from './moods.js';

describe('moods', () => {
  it('every mood has a look; no mood keeps the plain one', () => {
    for (const mood of GAME_MOODS) expect(MOOD_LOOKS[mood], mood).toBeDefined();
    expect(moodLook(undefined)).toBe(PLAIN_LOOK);
    expect(PLAIN_LOOK.outline).toBeNull();
    expect(PLAIN_LOOK.tintAmount).toBe(0);
  });

  it('every mood outlines things and keeps the light bright enough to see', () => {
    for (const mood of GAME_MOODS) {
      const look = MOOD_LOOKS[mood];
      expect(look.outline, mood).toMatch(/^#[0-9a-f]{6}$/);
      expect(look.skyLight + look.sunLight, mood).toBeGreaterThan(2);
      expect(look.tintAmount, mood).toBeLessThanOrEqual(0.6);
    }
  });

  it('mixes colors', () => {
    expect(mixColor('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixColor('#87c7ff', '#2a1f4d', 0)).toBe('#87c7ff');
    expect(mixColor('#87c7ff', '#2a1f4d', 1)).toBe('#2a1f4d');
    expect(mixColor('red', '#000000', 0.5)).toBe('red');
  });
});
