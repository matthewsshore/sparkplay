/**
 * The color of the strip below a side-on scene (see `GROUND_BAND`): a darker shade of the
 * scene's lowest ground, so the ground looks like it goes on under the buttons.
 */
import type { GameManifest } from '@sparkplay/spec';
import { darken, isImageSlot, placeholderFor } from './assets/placeholders.js';

const FALLBACK = '#3b2f2f';

export function groundFillColor(
  manifest: GameManifest,
  entities: readonly { entity: string; y: number }[],
): string {
  let lowest: { slot: string; y: number } | undefined;
  for (const e of entities) {
    const slot = manifest.entities[e.entity]?.asset;
    const def = slot === undefined ? undefined : manifest.assets[slot];
    if (!slot || def?.kind !== 'terrain') continue;
    if (!lowest || e.y > lowest.y) lowest = { slot, y: e.y };
  }
  if (!lowest) return FALLBACK;
  const def = manifest.assets[lowest.slot]!;
  return isImageSlot(def) ? darken(placeholderFor(lowest.slot, def).color, 0.3) : FALLBACK;
}
