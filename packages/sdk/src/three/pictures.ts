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
