import { readFileSync } from 'node:fs';
import { defaultClientConditions, defineConfig } from 'vite';

/** `2d` or `3d`, from the manifest: the build leaves out the drawing layer the game doesn't use. */
function gameView(): string {
  const manifest = JSON.parse(
    readFileSync(new URL('./src/manifest.json', import.meta.url), 'utf8'),
  ) as { display?: { view?: string } };
  return manifest.display?.view === '3d' ? '3d' : '2d';
}

export default defineConfig(({ mode }) => ({
  // Relative asset URLs so each immutable game version can be served from any path.
  base: './',
  build: {
    // Phaser alone is ~1.2 MB minified (~320 KB gzip). Bundle size is enforced by QA, not here.
    chunkSizeWarningLimit: 1500,
  },
  define: {
    // The test API (window.__spark) exists only in test builds: `vite build --mode test`.
    // Everywhere else this is false and the bundler strips the test API out.
    __SPARK_TEST__: JSON.stringify(mode === 'test'),
    __SPARK_VIEW__: JSON.stringify(gameView()),
  },
  resolve: {
    // Use workspace packages' TypeScript source directly (no pre-build needed).
    conditions: ['source', ...defaultClientConditions],
  },
}));
