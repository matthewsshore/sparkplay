/**
 * The error shown when real mode (`SPARKPLAY_PIXEL=real` or `SPARKPLAY_BUILDER=real`) is asked
 * for without an API key: a setup mistake, so it stops with a clear message instead of quietly
 * using the free stand-ins (scripted Pixel, 2D sample games).
 */
export const MISSING_KEY = (variable: string, what: string) =>
  `${variable}=real is set, but there's no API key, so real ${what} can't run. Set SPARKPLAY_ANTHROPIC_API_KEY (for example in apps/web/.env.local) and restart \`pnpm web\`, or remove ${variable}=real to use the free stand-ins.`;
