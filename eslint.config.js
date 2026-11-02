// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import { gameLintConfig } from './packages/qa/src/game-lint-rules.ts';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/dist-test/**',
      '**/coverage/**',
      '**/node_modules/**',
      'assets-source/**',
      // QA work folders and test copies of games.
      '**/.qa/**',
      'games/reference/.qa-test-*/**',
      // Games written by the coder agent (checked by QA, not repo lint).
      'games/generated/**',
      // Generated custom Phaser build and its build files.
      'packages/sdk/src/phaser/vendor/**',
      'packages/sdk/phaser-build/**',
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
    // QA files that drive window.__spark pull in its global type with a path reference.
    files: ['packages/qa/src/**/*.ts'],
    rules: { '@typescript-eslint/triple-slash-reference': ['error', { path: 'always' }] },
  },
  prettier,
  // Game code rules: deterministic (no Math.random, Date.now, setTimeout, ...) and no test API.
  gameLintConfig,
);
