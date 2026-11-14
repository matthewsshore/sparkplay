/** Where a built game's cover picture is served (see cover.ts). */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { bundleUrl } from '@/components/game-frame';
import { COVER_FILE } from './cover';
import { getBundleStore } from './index';

/** The URL of a bundle's cover picture, or undefined when it has none (older builds). */
export function coverUrl(bundleKey: string): string | undefined {
  try {
    const store = getBundleStore();
    return existsSync(join(store.distDir(bundleKey), COVER_FILE))
      ? bundleUrl(bundleKey, COVER_FILE)
      : undefined;
  } catch {
    return undefined;
  }
}
