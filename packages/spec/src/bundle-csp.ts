/**
 * Safari and the game lockdown (2026-12-17). Every game page carries the SDK's CSP
 * (`GAME_CSP` in packages/sdk/src/lockdown.ts) with `connect-src 'self'`, and the app serves
 * games sandboxed to an opaque origin. Chromium matches `'self'` to the page's URL there; Safari
 * (WebKit) matches it to nothing, so a 3D game's model files are refused on every iPad and iPhone.
 * The server that hosts a game therefore pins `connect-src` to the game's own folder when it
 * serves the page: narrower than `'self'` (only that build's files, not the rest of the site),
 * and the same in every browser. Old builds are fixed too, since it happens when served.
 */

/** A host header we accept: a host name or IPv4/IPv6 address, with an optional port. */
const HOST = /^(?:[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*|\[[0-9A-Fa-f:.]+\])(?::\d{1,5})?$/;
/** A folder path we accept: plain segments, starting and ending with a slash. */
const FOLDER = /^\/(?:[A-Za-z0-9._-]+\/)*$/;

/**
 * The game's folder as CSP sources, for both schemes (a proxy in front may change the scheme):
 * `http://<host><folder> https://<host><folder>`. Undefined when the host or folder looks wrong
 * (they come from the request, so nothing odd may reach the page).
 */
export function bundleSources(
  host: string | null | undefined,
  folder: string,
): string[] | undefined {
  if (!host || !HOST.test(host) || !FOLDER.test(folder) || folder.includes('/../'))
    return undefined;
  return [`http://${host}${folder}`, `https://${host}${folder}`];
}

/** `connect-src 'self'` in a page's CSP meta, as the lockdown writes it. */
const CONNECT_SELF = /(<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*\bconnect-src )'self'/i;

/**
 * The game page with `connect-src` pinned to its own folder (`bundleSources`) instead of
 * `'self'`. Unchanged when there are no sources or the page has no such CSP.
 */
export function pinConnectSrc(html: string, sources: readonly string[] | undefined): string {
  if (!sources || sources.length === 0) return html;
  return html.replace(CONNECT_SELF, (_, start: string) => `${start}${sources.join(' ')}`);
}
