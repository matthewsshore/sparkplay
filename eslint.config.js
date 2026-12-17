// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import nextPlugin from '@next/eslint-plugin-next';
import reactHooks from 'eslint-plugin-react-hooks';
import { gameLintConfig } from './packages/qa/src/game-lint-rules.ts';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/dist-test/**',
      '**/coverage/**',
      '**/node_modules/**',
      'assets-source/**',
      // One-off scripts that make the robot crew show's video (assets/show/*/README.md).
      'assets/show/**',
      // On-device voice files copied in by pnpm voice:model.
      'apps/web/public/voice/**',
      // QA work folders and test copies of games.
      '**/.qa/**',
      'games/reference/.qa-test-*/**',
      // Kids' games unpacked from `pnpm export-games` to measure on (git-ignored).
      'benchmark/real-games/**',
      // Games written by the coder agent (checked by QA, not repo lint).
      'games/generated/**',
      // Generated custom Phaser build and its build files.
      'packages/sdk/src/phaser/vendor/**',
      'packages/sdk/phaser-build/**',
      // Next.js build output and generated types.
      'apps/web/.next/**',
      'apps/web/next-env.d.ts',
      // Local dev data (database, built game bundles).
      'apps/web/.data/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // Plain JavaScript modules Node loads as they are (the build worker's source loader and
    // its tests' fake models): no TypeScript project to check them against.
    files: ['**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      parserOptions: { projectService: false, project: false, program: null },
      globals: { URL: 'readonly' },
    },
  },
  {
    // QA files that drive window.__spark pull in its global type with a path reference.
    files: ['packages/qa/src/**/*.ts'],
    rules: { '@typescript-eslint/triple-slash-reference': ['error', { path: 'always' }] },
  },
  {
    // The web app: Next.js and React hooks rules.
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { '@next/next': nextPlugin, 'react-hooks': reactHooks },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      ...reactHooks.configs.recommended.rules,
    },
    settings: { next: { rootDir: 'apps/web' } },
  },
  prettier,
  // Game code rules: deterministic (no Math.random, Date.now, setTimeout, ...) and no test API.
  gameLintConfig,
);
