/**
 * Taking the keyboard without a tap. A game in the app's frame (sandboxed, another origin) may
 * not take focus on its own in Chromium 158 and later unless the frame allows
 * `focus-without-user-activation`: `window.focus()` does nothing there but log a permissions
 * policy violation as an error. So the game only asks where it is allowed; the app's page hands
 * the frame the keyboard itself (`apps/web` FrameKeys), and a tap on the game always takes it.
 */

const FEATURE = 'focus-without-user-activation';

interface PolicyDocument {
  featurePolicy?: { features?: () => string[]; allowsFeature?: (feature: string) => boolean };
}

/**
 * True when this document may take focus without a tap: always where the browser has no such
 * policy (older Chromium, Safari, Firefox), else what the frame's permissions policy says.
 */
export function mayFocusWithoutTap(doc: object | undefined): boolean {
  // Not in TypeScript's DOM types: Chromium only.
  const policy = (doc as PolicyDocument | undefined)?.featurePolicy;
  // Asking about a feature the browser doesn't know logs a warning, so check it's known first.
  if (!policy?.features || !policy.allowsFeature || !policy.features().includes(FEATURE))
    return true;
  return policy.allowsFeature(FEATURE);
}

/** Takes the keyboard on start, where the browser lets a page do that without a tap. */
export function focusOnStart(win: Pick<Window, 'focus'>, doc: object | undefined): void {
  if (mayFocusWithoutTap(doc)) win.focus();
}
