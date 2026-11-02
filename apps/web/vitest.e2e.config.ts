import { defineConfig } from 'vitest/config';

/** Browser tests against the built app (`pnpm build` first): `pnpm e2e`. */
export default defineConfig({
  test: {
    include: ['apps/web/e2e/**/*.e2e.ts'],
    testTimeout: 120_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
});
