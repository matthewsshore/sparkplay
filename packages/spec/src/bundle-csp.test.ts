import { describe, expect, it } from 'vitest';
import { bundleSources, pinConnectSrc } from './bundle-csp.js';

const PAGE = `<head><meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; img-src 'self' data: blob:; connect-src 'self' data: blob:; base-uri 'none'"
    /></head>`;

describe('pinning a game page to its own folder (Safari)', () => {
  it("replaces connect-src 'self' with the game's folder only", () => {
    const pinned = pinConnectSrc(PAGE, bundleSources('play.example.com', '/bundles/g/b/'));
    expect(pinned).toContain(
      'connect-src http://play.example.com/bundles/g/b/ https://play.example.com/bundles/g/b/ data: blob:;',
    );
    // Everything else stays as the lockdown wrote it.
    expect(pinned).toContain("default-src 'self'; img-src 'self' data: blob:;");
  });

  it('accepts hosts with ports and IP addresses', () => {
    expect(bundleSources('127.0.0.1:4000', '/game/')).toEqual([
      'http://127.0.0.1:4000/game/',
      'https://127.0.0.1:4000/game/',
    ]);
    expect(bundleSources('[::1]:3000', '/game/')).toHaveLength(2);
  });

  it('refuses anything that could break out of the page, and leaves it unchanged', () => {
    for (const host of [undefined, '', 'a b', 'x"><script>', "x' 'unsafe-eval", 'x;y', 'x/y'])
      expect(bundleSources(host, '/game/'), String(host)).toBeUndefined();
    for (const folder of ['game/', '/game', '/a/../b/', "/a'/", '/a b/'])
      expect(bundleSources('x.com', folder), folder).toBeUndefined();
    expect(pinConnectSrc(PAGE, undefined)).toBe(PAGE);
  });

  it('leaves a page without the lockdown CSP alone', () => {
    const page = "<title>no csp</title><p>connect-src 'self'</p>";
    expect(pinConnectSrc(page, ['http://x/'])).toBe(page);
  });
});
