import { describe, expect, it } from 'vitest';
import {
  backgroundPictures,
  bottomColor,
  panoramaRepeats,
  topColor,
  paintingRepeat,
  PAINTING_PARALLAX,
  picturesToLoad,
} from './pictures.js';

describe("pictures in 3D games (a world's look drawn from the kid's picture)", () => {
  it('loads pictures for background and terrain slots only, and none in a sneak peek', () => {
    const slots = [
      { slot: 'sky', source: 'image' },
      { slot: 'ground', source: 'image' },
      { slot: 'hero', source: 'model' },
      { slot: 'coin', source: 'image' },
      { slot: 'tune', source: 'audio' },
    ];
    const assets = {
      sky: { kind: 'background' as const },
      ground: { kind: 'terrain' as const },
      hero: { kind: 'hero' as const },
      coin: { kind: 'collectible' as const },
      tune: { kind: 'music' as const },
    };
    expect(picturesToLoad(slots, assets, false)).toEqual(['sky', 'ground']);
    expect(picturesToLoad(slots, assets, true)).toEqual([]);
  });

  it('side-on: the first layer with a picture is a far painting, drifting slowly by default', () => {
    const has = (slot: string) => slot !== 'hills';
    expect(backgroundPictures([{ slot: 'hills' }, { slot: 'sky' }], has, false)).toEqual({
      painting: { slot: 'sky', parallax: PAINTING_PARALLAX },
    });
    expect(backgroundPictures([{ slot: 'sky', parallax: 0 }], has, false)).toEqual({
      painting: { slot: 'sky', parallax: 0 },
    });
    expect(backgroundPictures([{ slot: 'hills' }], has, false)).toEqual({});
  });

  it('walk-around: the first layer is the floor, a later picture the sky around it', () => {
    const has = (slot: string) => slot !== 'mist';
    expect(
      backgroundPictures([{ slot: 'floor' }, { slot: 'mist' }, { slot: 'sky' }], has, true),
    ).toEqual({ floor: 'floor', sky: 'sky' });
    // A floor drawn from its name (no picture) can still have a sky picture.
    expect(backgroundPictures([{ slot: 'mist' }, { slot: 'sky' }], has, true)).toEqual({
      sky: 'sky',
    });
  });

  it('a painting repeats sideways rather than stretching', () => {
    // A tall phone view (9:16) shows part of a 3:2 picture; a wide view shows more than one.
    expect(paintingRepeat(9 / 16, 3 / 2)).toBeCloseTo(0.375);
    expect(paintingRepeat(3, 3 / 2)).toBe(2);
  });

  it("takes the horizon's color from the bottom of the sky picture", () => {
    // 4 x 10: blue sky above, a pale haze in the bottom row.
    const width = 4;
    const height = 10;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        data.set(y === height - 1 ? [200, 220, 250, 255] : [40, 90, 200, 255], (y * width + x) * 4);
    expect(bottomColor(data, width, height)).toBe('#c8dcfa');
  });

  it("takes the sky's light from the top of the sky picture", () => {
    const width = 4;
    const height = 10;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        data.set(y === 0 ? [40, 90, 200, 255] : [200, 220, 250, 255], (y * width + x) * 4);
    expect(topColor(data, width, height)).toBe('#285ac8');
  });

  it('wraps a sky panorama an even number of times, each copy keeping its shape', () => {
    // A 3:2 picture round a ring 10 units out and 9 tall: 2*pi*10 / 13.5 = 4.65 -> 4.
    expect(panoramaRepeats(1.5, 10, 9)).toBe(4);
    expect(panoramaRepeats(1, 10, 9) % 2).toBe(0);
    expect(panoramaRepeats(20, 10, 9)).toBe(2);
  });
});
