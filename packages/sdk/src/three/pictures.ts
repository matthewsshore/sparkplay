/**
 * Pictures in 3D games: a world's look drawn from a picture (the backdrop and ground a kid's
 * world picture was turned into) comes in through the standard asset slots, as images:
 *
 * - **Background layers.** Side-on games: the first layer with a picture is a far painting that
 *   fills the view behind the level and drifts slower than it (its `parallax`). Walk-around
 *   games: the first layer's picture is the floor, repeated across the play area, and a later
 *   layer's picture is the sky and far scenery all around it.
 * - **Terrain slots.** Blocks drawn for a terrain slot with a picture are covered with it, and so
 *   is the ground band below a side-on level.
 *
 * A slot with a model keeps its model; a picture that fails to load keeps the drawn look.
 */
import type { AssetSlot } from '@sparkplay/spec';

/** The slots whose pictures a 3D game loads (background and terrain images). */
export function picturesToLoad(
  slots: readonly { slot: string; source: string }[],
  assets: Readonly<Record<string, Pick<AssetSlot, 'kind'>>>,
  sketch: boolean,
): string[] {
  if (sketch) return [];
  return slots
    .filter((s) => s.source === 'image')
    .filter((s) => assets[s.slot]?.kind === 'background' || assets[s.slot]?.kind === 'terrain')
    .map((s) => s.slot);
}

export interface BackgroundPictures {
  /** Side-on: the far painting and how fast it drifts (0 = fixed, 1 = with the level). */
  painting?: { slot: string; parallax: number };
  /** Walk-around: the floor. */
  floor?: string;
  /** Walk-around: the sky and far scenery around the play area. */
  sky?: string;
}

/** The default drift of a far painting: far scenery moves much slower than the level. */
export const PAINTING_PARALLAX = 0.15;

/** What a scene's background pictures become. */
export function backgroundPictures(
  layers: readonly { slot: string; parallax?: number | undefined }[],
  hasPicture: (slot: string) => boolean,
  walkAround: boolean,
): BackgroundPictures {
  if (walkAround) {
    const first = layers[0];
    const sky = layers.slice(1).find((l) => hasPicture(l.slot));
    return {
      ...(first && hasPicture(first.slot) && { floor: first.slot }),
      ...(sky && { sky: sky.slot }),
    };
  }
  const first = layers.find((l) => hasPicture(l.slot));
  return first
    ? { painting: { slot: first.slot, parallax: first.parallax ?? PAINTING_PARALLAX } }
    : {};
}

/** How many times a painting repeats across the view so the picture keeps its own shape. */
export function paintingRepeat(viewAspect: number, pictureAspect: number): number {
  return pictureAspect > 0 ? viewAspect / pictureAspect : 1;
}

/**
 * The color along the bottom of a picture (RGBA pixels, `width` wide): where a walk-around
 * game's sky ring meets the ground around the play area. The game's horizon and haze use it,
 * so the far ground fades into the picture instead of a color that doesn't belong.
 */
export function bottomColor(data: ArrayLike<number>, width: number, height: number): string {
  const rows = Math.max(1, Math.round(height / 10));
  const sum = [0, 0, 0];
  let count = 0;
  for (let y = height - rows; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      sum[0]! += data[i]!;
      sum[1]! += data[i + 1]!;
      sum[2]! += data[i + 2]!;
      count++;
    }
  const hex = (v: number) =>
    Math.round(v / Math.max(1, count))
      .toString(16)
      .padStart(2, '0');
  return `#${hex(sum[0]!)}${hex(sum[1]!)}${hex(sum[2]!)}`;
}

/** The color along the top of a picture (RGBA pixels): the sky's own light. */
export function topColor(data: ArrayLike<number>, width: number, height: number): string {
  const rows = Math.max(1, Math.round(height / 10));
  const flipped = new Uint8ClampedArray(width * rows * 4);
  for (let y = 0; y < rows; y++)
    for (let i = 0; i < width * 4; i++) flipped[y * width * 4 + i] = data[y * width * 4 + i]!;
  return bottomColor(flipped, width, rows);
}

/**
 * How many times a sky panorama repeats round a ring so each copy keeps the picture's shape:
 * always an even number, so mirrored copies meet without a seam where the ring closes.
 */
export function panoramaRepeats(pictureAspect: number, radius: number, tall: number): number {
  const fits = (2 * Math.PI * radius) / Math.max(1e-6, tall * pictureAspect);
  return Math.max(2, 2 * Math.round(fits / 2));
}
