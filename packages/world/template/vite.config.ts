import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  // Relative URLs, so a world can be served from any path.
  base: './',
  build: { chunkSizeWarningLimit: 1500, target: 'es2022' },
  resolve: { conditions: ['source', ...defaultClientConditions] },
});
