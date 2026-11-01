import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  // Relative asset URLs so each immutable game version can be served from any path.
  base: './',
  build: {
    // Phaser alone is ~1.2 MB minified (~320 KB gzip). Bundle size is enforced by QA, not here.
    chunkSizeWarningLimit: 1500,
  },
  resolve: {
    // Use workspace packages' TypeScript source directly (no pre-build needed).
    conditions: ['source', ...defaultClientConditions],
  },
});
