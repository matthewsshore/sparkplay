import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { GAME_CSP, installLockdown, isAllowedUrl } from './lockdown.js';

const location = {
  href: 'https://games.sparkplay.test/dragon/v3/index.html',
  origin: 'https://games.sparkplay.test',
};

function fakeWindow() {
  const listeners: Record<string, (e: Event) => void> = {};
  const opened: string[] = [];
  class FakeXHR {
    open(_method: string, url: string | URL) {
      opened.push(String(url));
    }
  }
  const win = {
    location,
    fetch: vi.fn((input: unknown) => Promise.resolve(typeof input === 'string' ? 'ok' : 'ok')),
    XMLHttpRequest: FakeXHR,
    WebSocket: class {},
    EventSource: class {},
    RTCPeerConnection: class {},
    open: vi.fn(),
    navigator: { sendBeacon: vi.fn() },
    document: {
      addEventListener: (type: string, fn: (e: Event) => void) => (listeners[type] = fn),
      removeEventListener: (type: string) => delete listeners[type],
    },
  };
  return { win, listeners, opened };
}

describe('isAllowedUrl', () => {
  it('allows the game’s own files and data:/blob: URLs only', () => {
    expect(isAllowedUrl('assets/hero.png', location)).toBe(true);
    expect(isAllowedUrl('/dragon/v3/sfx.ogg', location)).toBe(true);
    expect(isAllowedUrl('data:image/png;base64,AAAA', location)).toBe(true);
    expect(isAllowedUrl('blob:https://games.sparkplay.test/123', location)).toBe(true);
    expect(isAllowedUrl('https://evil.example/track', location)).toBe(false);
    expect(isAllowedUrl('//evil.example/x.png', location)).toBe(false);
    expect(isAllowedUrl('wss://games.sparkplay.test/ws', location)).toBe(false);
    expect(isAllowedUrl('javascript:alert(1)', location)).toBe(false);
  });
});

describe('installLockdown', () => {
  it('blocks fetch to other sites but lets the game load its own files', async () => {
    const { win } = fakeWindow();
    const restore = installLockdown(win);
    await expect(win.fetch('https://evil.example/x')).rejects.toThrow(/cannot use the network/);
    await expect(win.fetch('assets/hero.png')).resolves.toBe('ok');
    restore();
  });

  it('blocks XHR to other sites (Phaser’s loader still works for own files)', () => {
    const { win, opened } = fakeWindow();
    installLockdown(win);
    const xhr = new win.XMLHttpRequest();
    xhr.open('GET', 'assets/music.ogg');
    expect(opened).toEqual(['assets/music.ogg']);
    expect(() => xhr.open('GET', 'https://evil.example/x')).toThrow(
      /XMLHttpRequest https:\/\/evil\.example\/x/,
    );
  });

  it('blocks WebSocket, EventSource, WebRTC, sendBeacon and window.open', () => {
    const { win } = fakeWindow();
    installLockdown(win);
    expect(() => new (win.WebSocket as unknown as new () => unknown)()).toThrow(/WebSocket/);
    expect(() => new (win.EventSource as unknown as new () => unknown)()).toThrow(/EventSource/);
    expect(() => new (win.RTCPeerConnection as unknown as new () => unknown)()).toThrow(
      /RTCPeerConnection/,
    );
    expect(() => (win.navigator.sendBeacon as () => void)()).toThrow(/sendBeacon/);
    expect(() => (win.open as () => void)()).toThrow(/window\.open/);
  });

  it('stops external link clicks and form submits', () => {
    const { win, listeners } = fakeWindow();
    installLockdown(win);
    const click = (href: string) => {
      const event = {
        target: { closest: () => ({ getAttribute: () => href }) },
        preventDefault: vi.fn(),
      };
      listeners.click!(event as unknown as Event);
      return event.preventDefault;
    };
    expect(click('https://evil.example')).toHaveBeenCalled();
    expect(click('#top')).not.toHaveBeenCalled();
    const submit = { preventDefault: vi.fn() };
    listeners.submit!(submit as unknown as Event);
    expect(submit.preventDefault).toHaveBeenCalled();
  });

  it('can be installed twice safely and undone', async () => {
    const { win } = fakeWindow();
    const originalFetch = win.fetch;
    const restore = installLockdown(win);
    installLockdown(win);
    restore();
    expect(win.fetch).toBe(originalFetch);
    await expect(win.fetch('https://evil.example')).resolves.toBe('ok');
  });
});

describe('Content-Security-Policy', () => {
  it('every reference game page carries the game CSP', () => {
    const root = join(import.meta.dirname, '..', '..', '..', 'games', 'reference');
    // Hidden folders are other tests' broken copies, made and removed while this runs.
    const games = readdirSync(root, { withFileTypes: true }).filter(
      (d) => d.isDirectory() && !d.name.startsWith('.'),
    );
    for (const game of games) {
      const html = readFileSync(join(root, game.name, 'index.html'), 'utf8');
      expect(html, game.name).toContain(`content="${GAME_CSP}"`);
    }
  });
});
