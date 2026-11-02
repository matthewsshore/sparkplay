import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // React components in apps/web (the app itself builds with Next.js).
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: { '@/': new URL('./apps/web/src/', import.meta.url).pathname },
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
      'apps/*/src/**/*.test.{ts,tsx}',
      'scripts/**/*.test.ts',
    ],
  },
});
