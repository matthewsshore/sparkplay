/**
 * Network lockdown for games. Games may load only their own files (same origin) and `data:` /
 * `blob:` URLs; every other way of reaching the network or leaving the game is blocked:
 * fetch/XHR to other sites, WebSocket, EventSource, sendBeacon, WebRTC, window.open, external
 * links and form submits. The Content-Security-Policy in each game's index.html enforces the
 * same rules in the browser; this is the JavaScript layer (and gives readable errors).
 */

export const LOCKDOWN_MESSAGE =
  'Sparkplay games cannot use the network or open other pages. Load art and sound through asset slots.';

/** A Content-Security-Policy for game pages (also put in each game's index.html). */
export const GAME_CSP = [
  "default-src 'self'",
  // WebAssembly may compile (the SDK's ground physics, Rapier); JavaScript eval stays blocked.
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "connect-src 'self' data: blob:",
  "font-src 'self' data:",
  "frame-src 'none'",
  "object-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

/** The parts of `window` the lockdown touches (so tests can pass a fake). */
export interface LockdownTarget {
  location: { href: string; origin: string };
  fetch?: (input: unknown, init?: unknown) => Promise<unknown>;
  XMLHttpRequest?: new () => { open(method: string, url: string | URL, ...rest: unknown[]): void };
  WebSocket?: unknown;
  EventSource?: unknown;
  RTCPeerConnection?: unknown;
  open?: unknown;
  navigator?: { sendBeacon?: unknown };
  document?: {
    addEventListener(type: string, fn: (e: Event) => void, options?: boolean): void;
    removeEventListener(type: string, fn: (e: Event) => void, options?: boolean): void;
  };
}

/** True if a game may request `url`: its own origin, or a data:/blob: URL. */
export function isAllowedUrl(url: string, base: { href: string; origin: string }): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url, base.href);
  } catch {
    return false;
  }
  if (parsed.protocol === 'data:' || parsed.protocol === 'blob:') return true;
  return (
    (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.origin === base.origin
  );
}

function urlOf(input: unknown): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  if (input && typeof input === 'object' && 'url' in input) return String(input.url);
  return String(input);
}

const blocked = (what: string) =>
  function blockedApi(): never {
    throw new Error(`${what}: ${LOCKDOWN_MESSAGE}`);
  };

const LOCKED = Symbol.for('sparkplay.lockdown');

/**
 * Installs the lockdown on `win`. Safe to call more than once. Returns a function that undoes
 * it (used by tests).
 */
export function installLockdown(win: LockdownTarget): () => void {
  const marked = win as LockdownTarget & { [LOCKED]?: boolean };
  if (marked[LOCKED]) return () => {};
  marked[LOCKED] = true;
  const saved: [object, string, unknown][] = [];
  const replace = (obj: object | undefined, key: string, value: unknown) => {
    if (!obj || !(key in obj)) return;
    saved.push([obj, key, (obj as Record<string, unknown>)[key]]);
    Object.defineProperty(obj, key, { value, configurable: true, writable: false });
  };

  const originalFetch = win.fetch;
  if (originalFetch) {
    replace(win, 'fetch', (input: unknown, init?: unknown) => {
      const url = urlOf(input);
      if (!isAllowedUrl(url, win.location)) {
        return Promise.reject(new Error(`fetch ${url}: ${LOCKDOWN_MESSAGE}`));
      }
      return originalFetch.call(win, input, init);
    });
  }

  const OriginalXHR = win.XMLHttpRequest;
  if (OriginalXHR) {
    const location = win.location;
    class LockedXHR extends OriginalXHR {
      override open(method: string, url: string | URL, ...rest: unknown[]): void {
        const href = urlOf(url);
        if (!isAllowedUrl(href, location))
          throw new Error(`XMLHttpRequest ${href}: ${LOCKDOWN_MESSAGE}`);
        super.open(method, url, ...rest);
      }
    }
    replace(win, 'XMLHttpRequest', LockedXHR);
  }

  replace(win, 'WebSocket', blocked('WebSocket'));
  replace(win, 'EventSource', blocked('EventSource'));
  replace(win, 'RTCPeerConnection', blocked('RTCPeerConnection'));
  replace(win, 'open', blocked('window.open'));
  replace(win.navigator, 'sendBeacon', blocked('navigator.sendBeacon'));

  // External links and form submits (games are a canvas, but just in case).
  const onClick = (event: Event) => {
    const target = event.target as {
      closest?: (s: string) => { getAttribute(n: string): string | null } | null;
    } | null;
    const link = target?.closest?.('a[href]');
    const href = link?.getAttribute('href');
    if (href && !isAllowedUrl(href, win.location)) event.preventDefault();
  };
  const onSubmit = (event: Event) => event.preventDefault();
  win.document?.addEventListener('click', onClick, true);
  win.document?.addEventListener('submit', onSubmit, true);

  return () => {
    for (const [obj, key, value] of saved.reverse()) {
      Object.defineProperty(obj, key, { value, configurable: true, writable: true });
    }
    win.document?.removeEventListener('click', onClick, true);
    win.document?.removeEventListener('submit', onSubmit, true);
    marked[LOCKED] = false;
  };
}
