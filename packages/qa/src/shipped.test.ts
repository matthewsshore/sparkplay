import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkShipped } from './shipped.js';

const root = join(import.meta.dirname, '..', '..', '..');
const hill = join(root, 'games', 'reference', 'hill-3d', 'dist');
const temp = mkdtempSync(join(tmpdir(), 'shipped-'));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

describe('the shipped check: the hosted files must draw a game', () => {
  it.skipIf(!existsSync(hill))(
    'a working production build passes, served sandboxed the way the app serves it',
    async () => {
      // Chromium only: Safari can't load 3D models in the sandboxed frame yet (safari.test.ts).
      const check = await checkShipped(
        hill,
        { display: { width: 1280, height: 720 } },
        { webkit: false },
      );
      expect(check.errors).toEqual([]);
      expect(check).toMatchObject({ ok: true, blank: false });
    },
    40_000,
  );

  it('a black screen with an error fails, and says why', async () => {
    const dir = join(temp, 'black');
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, 'index.html'),
      '<body style="margin:0;background:#000"><script>throw new Error("boom")</script></body>',
    );
    const check = await checkShipped(dir, undefined, { timeoutMs: 2000 });
    expect(check.ok).toBe(false);
    expect(check.blank).toBe(true);
    expect(check.problem).toMatch(/blank screen.*boom/);
  }, 20_000);

  it('no index.html fails', async () => {
    const check = await checkShipped(join(temp, 'missing'), undefined);
    expect(check.ok).toBe(false);
    expect(check.problem).toMatch(/no index.html/);
  });
});
