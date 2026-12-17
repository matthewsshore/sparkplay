import { describe, expect, it } from 'vitest';
import { describeKidLook, kidLook, kidLookOf, LOOK_NOTE, specKidLook } from './kid-look.js';

const sky = (text: string) => kidLook(text).sky?.name;

describe("the look in a kid's words", () => {
  it('reads the color of the sky or background, before or after it', () => {
    expect(sky('I want a black background')).toBe('black');
    expect(sky('a pink sky with clouds')).toBe('pink');
    expect(sky('the background should be black')).toBe('black');
    expect(sky('make the sky purple')).toBe('purple');
    expect(sky('a pink and purple sky')).toBe('pink');
    expect(sky('a dark blue sky')).toBe('blue');
    expect(sky('a dark background')).toBe('dark');
    expect(kidLook('a black background').sky).toEqual({
      name: 'black',
      color: '#000000',
      horizon: '#0b0b14',
    });
  });

  it('reads the ground and the light', () => {
    expect(kidLook('purple grass').ground?.name).toBe('purple');
    expect(kidLook('make it night').light).toBe('night');
    expect(kidLook('a forest at nighttime').light).toBe('night');
    expect(kidLook('at sunset on the beach').light).toBe('golden');
    expect(kidLook('a castle under the sea').light).toBe('underwater');
    expect(kidLook('a cat in space').light).toBe('space');
    expect(kidLook('a sunny haunted house').light).toBe('day');
  });

  it('ignores colors that are not the sky, ground or light', () => {
    expect(kidLook('a black cat who collects pink gems')).toEqual({});
    expect(kidLook('a blue sky').sky?.name).toBe('blue');
  });

  it('the last thing the kid said wins', () => {
    expect(sky('a pink sky... no, a black sky')).toBe('black');
    expect(kidLookOf(['a pink sky', 'make it night', 'a green sky'])).toMatchObject({
      sky: { name: 'green' },
      light: 'night',
    });
  });

  it('writes a look in words that read back as the same look', () => {
    const look = kidLookOf(['a black background', 'make it night', 'pink grass']);
    const words = describeKidLook(look);
    expect(words).toBe('black sky, pink ground, at night');
    expect(kidLook(words)).toEqual(look);
    for (const light of ['in the daytime', 'at sunset', 'under the sea', 'in space'])
      expect(describeKidLook(kidLook(light))).toBe(light);
  });

  it("reads a plan's place, goal and notes, the look note last", () => {
    expect(
      specKidLook({
        core: { goal: { value: 'collect fish at sunset' } },
        flavor: { setting: { value: 'a cat house with a pink sky' } },
        notes: [{ value: `${LOOK_NOTE} black sky` }, { value: 'the cat can purr' }],
      }),
    ).toMatchObject({ light: 'golden', sky: { name: 'black' } });
    expect(specKidLook(undefined)).toEqual({});
  });
});
