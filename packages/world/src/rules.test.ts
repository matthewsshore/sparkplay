import { describe, expect, it } from 'vitest';
import type { World } from '@sparkplay/spec';
import { groundColor, levelFor, placeholderColor, thingHeight, xpAt } from './rules.js';

const world = {
  lands: [
    { id: 'town', opensAtLevel: 1 },
    { id: 'glade', opensAtLevel: 2 },
  ],
} as unknown as World;

describe('world rules', () => {
  it("levels up like Tyler's game: 50 XP to level 2, then 25 more each level", () => {
    expect(xpAt(1)).toBe(0);
    expect(xpAt(2)).toBe(50);
    expect(xpAt(3)).toBe(125);
    expect(levelFor(world, undefined, 49)).toBe(1);
    expect(levelFor(world, undefined, 50)).toBe(2);
    expect(levelFor(world, undefined, 125)).toBe(3);
  });

  it('knows the level each land opens at', () => {
    expect(levelFor(world, 'glade')).toBe(2);
    expect(levelFor(world, 'town')).toBe(1);
  });

  it('colors the ground from its word, and gives each stand-in a steady color', () => {
    expect(groundColor('sand')).toBe(groundColor('white sand'));
    expect(groundColor('snow')).not.toBe(groundColor('grass'));
    expect(placeholderColor('coral')).toBe(placeholderColor('coral'));
    expect(placeholderColor('coral')).not.toBe(placeholderColor('kelp'));
  });
});

describe('thing sizes', () => {
  it('draws small things small and tall things tall, giant ones bigger', () => {
    expect(thingHeight('starfish', 'scenery')).toBeLessThan(thingHeight('coral', 'scenery'));
    expect(thingHeight('giant shell', 'prop')).toBeGreaterThan(thingHeight('shell', 'prop'));
    expect(thingHeight('mystery thing', 'scenery')).toBe(3.2);
    expect(thingHeight('grass', 'scenery')).toBeLessThan(1);
    expect(thingHeight('starfish', 'pet')).toBe(0.9);
  });
});
