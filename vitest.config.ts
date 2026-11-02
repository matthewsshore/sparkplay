import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Use workspace packages' TypeScript source directly (no pre-build needed).
    conditions: ['source', ...defaultServerConditions],
  },
  ssr: {
    resolve: { conditions: ['source', ...defaultServerConditions] },
  },
  test: {
    include: [
      'packages/*/src/**/*.test.ts',
      'games/reference/*/src/**/*.test.ts',
      'scripts/**/*.test.ts',
    ],
  },
});
