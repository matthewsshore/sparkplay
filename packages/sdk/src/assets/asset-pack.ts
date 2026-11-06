/**
 * Asset packs: real art and sound for a game's slots, supplied by the platform (the asset
 * pipeline), never written into game code. Slots without an entry use placeholders.
 */
import type { GameManifest } from '@sparkplay/spec';
import { isImageSlot } from './placeholders.js';

/** Slot id → file URL. Relative paths (served with the game) or `data:` URLs only. */
export type AssetPack = Readonly<Record<string, string>>;

/** How a slot will be drawn or played. */
export type ResolvedSlot =
  | { slot: string; source: 'image'; url: string }
  /** A 3D model (`.glb`), drawn by 3D games only. */
  | { slot: string; source: 'model'; url: string }
  | { slot: string; source: 'audio'; url: string }
  | { slot: string; source: 'placeholder' }
  | { slot: string; source: 'silent' };

/** A 3D model file: a relative path ending in `.glb` (binary glTF, everything in one file). */
export function isModelUrl(url: string): boolean {
  return /\.glb(\?.*)?$/i.test(url) && !url.startsWith('data:');
}

/** Allowed asset URL: a relative path (no scheme, no `//host`) or a `data:image/` / `data:audio/` URL. */
export function isAllowedAssetUrl(url: string): boolean {
  if (/^data:(image|audio)\//i.test(url)) return true;
  if (url.startsWith('//') || url.startsWith('\\')) return false;
  return !/^[a-z][a-z0-9+.-]*:/i.test(url) && url.length > 0 && url.length <= 500;
}

/**
 * Checks a pack against the manifest and says how each slot will be drawn or played.
 * Throws a readable error for unknown slots or disallowed URLs.
 */
export function resolveAssets(manifest: GameManifest, pack: AssetPack = {}): ResolvedSlot[] {
  const view = manifest.display?.view ?? '2d';
  const slotIds = Object.keys(manifest.assets);
  for (const [slot, url] of Object.entries(pack)) {
    if (!Object.hasOwn(manifest.assets, slot)) {
      throw new Error(
        `createGame: asset pack has unknown slot ${JSON.stringify(slot)}. Slots: ${slotIds.join(', ')}.`,
      );
    }
    if (typeof url !== 'string' || !isAllowedAssetUrl(url)) {
      throw new Error(
        `createGame: asset for slot ${JSON.stringify(slot)} must be a relative path or a data: URL, got ${JSON.stringify(url)}. Games can't load files from other sites.`,
      );
    }
  }
  return slotIds.map((slot): ResolvedSlot => {
    const url = Object.hasOwn(pack, slot) ? pack[slot] : undefined;
    const image = isImageSlot(manifest.assets[slot]!);
    if (url === undefined) return { slot, source: image ? 'placeholder' : 'silent' };
    if (isModelUrl(url)) {
      if (
        !image ||
        manifest.assets[slot]!.kind === 'background' ||
        manifest.assets[slot]!.kind === 'ui'
      ) {
        throw new Error(
          `createGame: slot ${JSON.stringify(slot)} can't use a 3D model (${url}). Models are for heroes, enemies, collectibles, hazards and terrain.`,
        );
      }
      if (view !== '3d') {
        throw new Error(
          `createGame: slot ${JSON.stringify(slot)} has a 3D model (${url}), but this game is 2D. Set "display": { "view": "3d" } or use an image.`,
        );
      }
      return { slot, source: 'model', url };
    }
    return { slot, source: image ? 'image' : 'audio', url };
  });
}
