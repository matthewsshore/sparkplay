import { describe, expect, it } from 'vitest';
import { LOOK_LIGHTS } from '@sparkplay/spec';
import { heroLight, LOOK_RECIPES, MIN_HERO_LIGHT, resolveLook } from './world-look.js';

describe('the look of a 3D world', () => {
  it("starts from Tyler's day: a warm sun, a sky-blue fill, a little glow, richer colors", () => {
    const day = resolveLook(undefined);
    expect(day.light).toBe('day');
    expect(day.sun.color).toBe('#fff1da');
    expect(day.fill.color).toBe('#c9dcff');
    expect(day.saturation).toBeCloseTo(1.08);
    expect(day.glow).toBeGreaterThan(0);
    expect(day.fog?.color).toBe('#d3e6f3');
  });

  it("takes the kind of light's recipe, then the world's own colors", () => {
    const night = resolveLook({
      look: { light: 'night', colors: { sky: '#101830', fog: '#202040' }, glowing: ['lamp'] },
    });
    expect(night.light).toBe('night');
    expect(night.sky.top).toBe('#101830');
    expect(night.fog?.color).toBe('#202040');
    expect(night.sun.color).toBe(LOOK_RECIPES.night.sun.color);
    expect(night.glowing.has('lamp')).toBe(true);
    expect(night.glow).toBeGreaterThan(LOOK_RECIPES.day.glow);
  });

  it('keeps games made with moods looking as they did', () => {
    expect(resolveLook({ mood: 'spooky' }).light).toBe('night');
    expect(resolveLook({ mood: 'cozy' }).light).toBe('golden');
    expect(resolveLook({ mood: 'space' }).light).toBe('space');
  });

  it('always lets kids see their hero: every recipe, and a very dark world', () => {
    for (const light of LOOK_LIGHTS)
      expect(heroLight(resolveLook({ look: { light } })), light).toBeGreaterThanOrEqual(
        MIN_HERO_LIGHT - 1e-9,
      );
    const pitch = resolveLook({
      look: { light: 'night', colors: { sun: '#050505', fill: '#101020' } },
    });
    expect(heroLight(pitch)).toBeGreaterThanOrEqual(MIN_HERO_LIGHT - 1e-9);
  });

  it('skips the costly effects where the browser draws without a GPU', () => {
    expect(resolveLook(undefined, 'gpu').effects).toEqual({
      bloom: true,
      softShadows: true,
      shadows: true,
    });
    // Without a GPU (QA's software renderer) shadows go too: they draw the scene twice.
    expect(resolveLook(undefined, 'software').effects).toEqual({
      bloom: false,
      softShadows: false,
      shadows: false,
    });
  });
});
