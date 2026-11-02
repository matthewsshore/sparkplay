/**
 * Proves the test API never ships: a production build of a real game contains none of it,
 * while a test build (`vite build --mode test`) does.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';

const gameDir = join(import.meta.dirname, '..', '..', '..', '..', 'games', 'reference', 'blank');
const outRoot = mkdtempSync(join(tmpdir(), 'spark-strip-'));

/** Strings that only exist in the test API. */
const TEST_API_MARKERS = ['__spark', 'sendInput', 'getInputLog', 'screenshot'];

async function buildGame(mode: 'production' | 'test'): Promise<string> {
  const outDir = join(outRoot, mode);
  await build({
    root: gameDir,
    configFile: join(gameDir, 'vite.config.ts'),
    mode,
    logLevel: 'silent',
    build: { outDir, emptyOutDir: true },
  });
  const assets = join(outDir, 'assets');
  return readdirSync(assets)
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync(join(assets, f), 'utf8'))
    .join('\n');
}

afterAll(() => rmSync(outRoot, { recursive: true, force: true }));

describe('test API build stripping', () => {
  it('production builds contain no test API', { timeout: 120_000 }, async () => {
    const code = await buildGame('production');
    expect(code.length).toBeGreaterThan(100_000); // Sanity: this is the real game bundle.
    for (const marker of TEST_API_MARKERS) expect(code, marker).not.toContain(marker);
  });

  it('test builds contain it', { timeout: 120_000 }, async () => {
    const code = await buildGame('test');
    for (const marker of TEST_API_MARKERS) expect(code, marker).toContain(marker);
  });
});
