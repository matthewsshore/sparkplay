/**
 * How a real picture fills an entity's box in a flat (2D) game. A picture keeps close to its own
 * proportions (a long snake in a square box isn't pulled tall), standing on the bottom of the
 * box, and a long strip (spikes, lava) shows it several times side by side, so a kid's drawing is
 * never smeared across the level. Drawing only: the box is still what collides.
 */

/** How far a picture may be pulled out of its own proportions to fill the box. */
export const MAX_STRETCH = 1.5;
/** A box this many times longer than it is wide, and than the picture, repeats it. */
export const STRIP = 2.5;

export interface PictureFit {
  /** The drawn size, and how far its middle is below the middle of the box. */
  width: number;
  height: number;
  offsetY: number;
  /** Copies across and down (1 and 1 unless the box is a strip). */
  across: number;
  down: number;
}

interface Size {
  width: number;
  height: number;
}

export function fitPicture(box: Size, picture: Size): PictureFit {
  const boxShape = box.width / box.height;
  /** Over 1: the box is wider than the picture; under 1: it's taller. */
  const ratio = boxShape / (picture.width / picture.height);
  const whole = { ...box, offsetY: 0, across: 1, down: 1 };
  if (boxShape >= STRIP && ratio >= STRIP) return { ...whole, across: Math.round(ratio) };
  if (boxShape <= 1 / STRIP && ratio <= 1 / STRIP) return { ...whole, down: Math.round(1 / ratio) };
  if (ratio > MAX_STRETCH) return { ...whole, width: (box.width * MAX_STRETCH) / ratio };
  if (ratio < 1 / MAX_STRETCH) {
    const height = box.height * ratio * MAX_STRETCH;
    return { ...whole, height, offsetY: (box.height - height) / 2 };
  }
  return whole;
}
