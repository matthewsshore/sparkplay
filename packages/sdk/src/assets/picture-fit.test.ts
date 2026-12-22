import { describe, expect, it } from 'vitest';
import { fitPicture } from './picture-fit.js';

const size = (width: number, height: number) => ({ width, height });

describe('a picture in an entity’s box', () => {
  it('fills a box close to its own shape', () => {
    expect(fitPicture(size(60, 72), size(256, 256))).toEqual({
      ...size(60, 72),
      offsetY: 0,
      across: 1,
      down: 1,
    });
  });

  it('keeps a long creature long in a square box, standing on the bottom', () => {
    // A snake three times as long as it is tall.
    const fit = fitPicture(size(60, 60), size(240, 80));
    expect(fit).toMatchObject({ width: 60, height: 30, offsetY: 15, across: 1, down: 1 });
  });

  it('keeps a tall thing narrow in a wide box', () => {
    const fit = fitPicture(size(100, 50), size(100, 100));
    expect(fit).toMatchObject({ width: 75, height: 50, offsetY: 0, across: 1 });
  });

  it('repeats along a strip, and never repeats in a box that is not one', () => {
    expect(fitPicture(size(400, 40), size(256, 256))).toMatchObject({
      ...size(400, 40),
      across: 10,
      down: 1,
    });
    expect(fitPicture(size(40, 200), size(256, 256))).toMatchObject({ across: 1, down: 5 });
    // A long picture already fits its strip.
    expect(fitPicture(size(300, 100), size(300, 100))).toMatchObject({ across: 1, down: 1 });
    expect(fitPicture(size(50, 50), size(400, 50))).toMatchObject({ across: 1, down: 1 });
  });
});
