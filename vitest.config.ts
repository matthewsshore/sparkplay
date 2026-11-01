import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'games/reference/*/src/**/*.test.ts'],
  },
});
