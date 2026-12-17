/**
 * Safari where kids play (2026-12-17, roadmap B1): many kids play on an iPad or an iPhone, where
 * every browser is Safari's engine. QA's other checks run in Chromium, so a game that only breaks
 * in Safari (a Chrome-only API, a WebGL difference, a sandboxed-frame rule) would reach kids
 * unseen. These checks open the game in Playwright's WebKit (close to Safari, not identical) at
 * iPhone and iPad sizes.
 *
 * WebKit is a separate browser download (`playwright install --with-deps webkit`). Where it isn't
 * installed the Safari checks are skipped with a note, unless `SPARKPLAY_QA_WEBKIT=required` (CI),
 * where a missing WebKit fails. `SPARKPLAY_QA_WEBKIT=off` turns them off.
 */
import { existsSync } from 'node:fs';
import { devices, webkit, type Browser, type BrowserContextOptions } from 'playwright';
import type { GameManifest } from '@sparkplay/spec';

export interface SafariDevice {
  /** How a message names it: "an iPhone", "an iPad". */
  name: 'iPhone' | 'iPad';
  /** Portrait size in CSS pixels. */
  width: number;
  height: number;
  userAgent: string;
}

/** A common iPhone and a common iPad, held upright (turned sideways for a landscape game). */
export const SAFARI_DEVICES: readonly SafariDevice[] = [
  { name: 'iPhone', width: 390, height: 844, userAgent: devices['iPhone 15'].userAgent },
  { name: 'iPad', width: 834, height: 1194, userAgent: devices['iPad Pro 11'].userAgent },
];

/** "an iPhone" / "an iPad". */
export const onDevice = (device: Pick<SafariDevice, 'name'>) => `in Safari on an ${device.name}`;

/** The device as a kid holds it for this game: sideways for a game wider than tall. */
export function safariSize(
  device: SafariDevice,
  manifest: Pick<GameManifest, 'display'> | undefined,
): { width: number; height: number } {
  const display = manifest?.display;
  const wide = (display?.width ?? 0) > (display?.height ?? 0);
  return wide
    ? { width: device.height, height: device.width }
    : { width: device.width, height: device.height };
}

/** Page options for a device (touch, mobile, Safari's user agent; 1x pixels to keep it quick). */
export function safariPage(
  device: SafariDevice,
  manifest: Pick<GameManifest, 'display'> | undefined,
): BrowserContextOptions & { viewport: { width: number; height: number } } {
  return {
    viewport: safariSize(device, manifest),
    userAgent: device.userAgent,
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  };
}

export type SafariMode = 'auto' | 'required' | 'off';

/** `SPARKPLAY_QA_WEBKIT`: `required` (CI), `off`, or anything else for "when installed". */
export function safariMode(env: NodeJS.ProcessEnv = process.env): SafariMode {
  const value = env['SPARKPLAY_QA_WEBKIT']?.trim().toLowerCase();
  return value === 'required' || value === 'off' ? value : 'auto';
}

/** True when Playwright's WebKit is downloaded on this machine. */
export function webkitInstalled(): boolean {
  try {
    return existsSync(webkit.executablePath());
  } catch {
    return false;
  }
}

/** What to say when WebKit is missing. */
export const WEBKIT_MISSING =
  'WebKit (Safari) is not installed for Playwright: run `pnpm --filter @sparkplay/qa exec playwright install --with-deps webkit`.';

/**
 * WebKit to check with: `{ browser }` (close it when done), `{ skipped }` with why, or `{ missing }`
 * when it is required and not installed.
 */
export async function launchSafari(
  mode: SafariMode = safariMode(),
): Promise<{ browser: Browser } | { skipped: string } | { missing: string }> {
  if (mode === 'off') return { skipped: 'Safari checks are off (SPARKPLAY_QA_WEBKIT=off).' };
  if (!webkitInstalled())
    return mode === 'required' ? { missing: WEBKIT_MISSING } : { skipped: WEBKIT_MISSING };
  return { browser: await webkit.launch() };
}
