import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, webkit, type Browser } from 'playwright';
import type { QaContext } from './layers/layer.js';
import { safariSmoke, smokeTest } from './layers/smoke.js';
import { copyGame, editFile, removeCopies } from './mutation/workspace.js';
import { launchSafari, safariMode, safariSize, SAFARI_DEVICES, webkitInstalled } from './safari.js';
import { checkShipped } from './shipped.js';
import { GAME_CSP } from '@sparkplay/sdk/headless';

describe('Safari settings', () => {
  it('reads SPARKPLAY_QA_WEBKIT', () => {
    expect(safariMode({})).toBe('auto');
    expect(safariMode({ SPARKPLAY_QA_WEBKIT: 'required' })).toBe('required');
    expect(safariMode({ SPARKPLAY_QA_WEBKIT: ' OFF ' })).toBe('off');
    expect(safariMode({ SPARKPLAY_QA_WEBKIT: 'yes' })).toBe('auto');
  });

  it('is off when asked, without launching anything', async () => {
    const result = await launchSafari('off');
    expect('skipped' in result && result.skipped).toMatch(/off/);
  });

  it('holds an iPhone and an iPad the way a kid does for the game', () => {
    expect(SAFARI_DEVICES.map((d) => d.name)).toEqual(['iPhone', 'iPad']);
    const ipad = SAFARI_DEVICES[1]!;
    expect(safariSize(ipad, { display: { width: 720, height: 1280 } })).toEqual({
      width: 834,
      height: 1194,
    });
    expect(safariSize(ipad, { display: { width: 1280, height: 720 } })).toEqual({
      width: 1194,
      height: 834,
    });
  });
});

/** WebKit is downloaded separately; CI requires it (SPARKPLAY_QA_WEBKIT=required). */
const noWebkit = !webkitInstalled() && safariMode() !== 'required';
const root = join(import.meta.dirname, '..', '..', '..');
const temp = mkdtempSync(join(tmpdir(), 'safari-'));

/**
 * A Safari-only bug: `requestIdleCallback` is in Chrome but not in Safari, so a game that waits
 * for it works in Chromium and throws ("Can't find variable") on every iPad and iPhone.
 */
const SAFARI_ONLY_BUG = 'requestIdleCallback(() => {});\n';

describe.skipIf(noWebkit)('Safari checks (WebKit)', { timeout: 180_000 }, () => {
  let chrome: Browser;
  let safari: Browser;
  beforeAll(async () => {
    chrome = await chromium.launch();
    safari = await webkit.launch();
  });
  afterAll(async () => {
    await chrome.close();
    await safari.close();
    removeCopies();
    rmSync(temp, { recursive: true, force: true });
  });

  const context = (gameDir: string): QaContext => ({
    gameDir,
    gameId: 'test',
    workDir: mkdtempSync(join(tmpdir(), 'qa-safari-')),
    metrics: { fps: 0, bundleKb: 0 },
    budgetSeconds: 30,
  });

  it('a working game starts and runs in Safari on an iPhone and an iPad', async () => {
    const result = await safariSmoke(context(copyGame('dragon-star-dash')), { browser: safari });
    expect(result.failures).toEqual([]);
    expect(result.note).toBe('Safari: iPhone, iPad');
  });

  it('smoke catches a planted Safari-only bug that Chromium misses', async () => {
    const dir = copyGame('dragon-star-dash');
    editFile(dir, 'src/main.ts', (s) => `${SAFARI_ONLY_BUG}${s}`);
    const ctx = context(dir);
    const inChrome = await smokeTest(ctx, chrome);
    expect(inChrome.filter((f) => !f.message.startsWith('Low frame rate'))).toEqual([]);
    const { failures } = await safariSmoke(ctx, { browser: safari });
    expect(failures[0]).toMatchObject({ severity: 'blocker' });
    expect(failures[0]!.message).toMatch(
      /didn't start in Safari on an iPhone within 15 s\. First error: Uncaught: .*requestIdleCallback/,
    );
  });

  it('the shipped check catches a production build that only stays blank in Safari', async () => {
    const dir = join(temp, 'idle');
    mkdirSync(dir, { recursive: true });
    // Draws stripes once the browser is idle: fine in Chromium, a blank screen in Safari.
    writeFileSync(
      join(dir, 'index.html'),
      `<body style="margin:0;background:#000"><canvas width="300" height="300"></canvas><script>
${SAFARI_ONLY_BUG.replace(
  '() => {}',
  `() => {
  const g = document.querySelector('canvas').getContext('2d');
  for (let i = 0; i < 30; i++) { g.fillStyle = 'hsl(' + i * 12 + ',90%,55%)'; g.fillRect(i * 10, 0, 10, 300); }
}`,
)}</script></body>`,
    );
    const inChrome = await checkShipped(dir, undefined, {
      browser: chrome,
      webkit: false,
      timeoutMs: 4000,
    });
    expect(inChrome).toMatchObject({ ok: true, blank: false });

    const check = await checkShipped(dir, undefined, {
      browser: chrome,
      webkit: safari,
      timeoutMs: 4000,
    });
    expect(check).toMatchObject({ ok: false, blank: true, device: 'iPhone' });
    expect(check.problem).toMatch(
      /hosted, in Safari on an iPhone, stays a blank screen: .*requestIdleCallback/,
    );
  });

  /**
   * Was a known issue (found 2026-12-17): the lockdown CSP's connect-src 'self' matched nothing in
   * Safari inside the app's sandboxed frame, so 3D games couldn't load their models. The page is
   * now served with connect-src pinned to the game's folder (packages/spec bundle-csp.ts).
   */
  it.each(['hill-3d', 'meadow-3d'])(
    'the %s production build loads its models and draws in Safari on an iPhone and an iPad',
    async (game) => {
      const dist = join(root, 'games', 'reference', game, 'dist');
      if (!existsSync(dist)) return;
      const check = await checkShipped(
        dist,
        { display: { width: 1280, height: 720 } },
        { browser: false, webkit: safari },
      );
      expect(check.errors).toEqual([]);
      expect(check).toMatchObject({ ok: true, safari: 'checked on iPhone and iPad' });
    },
  );

  it('a hosted game can fetch its own files but nothing else on the server, in both browsers', async () => {
    const dir = join(temp, 'fetcher');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'own.json'), '{"ok":true}');
    // The page's CSP allows only its own script files (as a real game's does).
    writeFileSync(
      join(dir, 'game.js'),
      `(async () => {
  const own = await (await fetch('own.json')).json();
  if (!own.ok) throw new Error('OWN FILE MISSING');
  let leaked = false;
  try { await fetch('/elsewhere.txt'); leaked = true; } catch {}
  if (leaked) throw new Error('LEAKED OUTSIDE THE BUNDLE');
  const g = document.querySelector('canvas').getContext('2d');
  for (let i = 0; i < 30; i++) { g.fillStyle = 'hsl(' + i * 12 + ',90%,55%)'; g.fillRect(i * 10, 0, 10, 300); }
})();
`,
    );
    writeFileSync(
      join(dir, 'index.html'),
      `<!doctype html><head><meta http-equiv="Content-Security-Policy" content="${GAME_CSP}" /></head>
<body style="margin:0"><canvas width="300" height="300"></canvas><script src="game.js"></script></body>`,
    );
    for (const options of [
      { browser: chrome, webkit: false as const },
      { browser: false as const, webkit: safari },
    ]) {
      const check = await checkShipped(dir, undefined, { ...options, timeoutMs: 4000 });
      // It drew (its own file loaded and nothing leaked), and the outside fetch was refused.
      expect(check.blank).toBe(false);
      expect(check.errors.join('\n')).not.toMatch(/LEAKED|OWN FILE/);
      expect(check.errors.join('\n')).toMatch(/elsewhere\.txt/);
    }
  });
});
