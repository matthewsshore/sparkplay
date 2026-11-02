import { defaultClientConditions, defineConfig } from 'vite';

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
  },
  resolve: {
    // Use workspace packages' TypeScript source directly (no pre-build needed).
    conditions: ['source', ...defaultClientConditions],
  },
}));
