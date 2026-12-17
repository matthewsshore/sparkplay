import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runQa } from '../run.js';
import { copyGame, editFile, removeCopies } from '../mutation/workspace.js';
import {
  checkTemplate,
  lintGame,
  staticLayer,
  typecheckGame,
  typecheckGameAsync,
} from './static.js';
import { reusableBuild } from '../build-reuse.js';

afterAll(removeCopies);
const edit = editFile;
let n = 0;

describe('static layer', () => {
  it(
    'passes a reference game end to end (lint, types, template, build, size)',
    { timeout: 120_000 },
    async () => {
      const gameDir = copyGame();
      const workDir = join(tmpdir(), `qa-static-${n++}`);
      const report = await runQa({ gameDir, layers: [staticLayer], workDir });
      expect(report.failures).toEqual([]);
      expect(report.pass).toBe(true);
      expect(report.metrics.bundleKb).toBeGreaterThan(200);
      // The app can host this production build as long as the game is unchanged.
      expect(reusableBuild(gameDir, [workDir])).toBe(join(workDir, 'build'));
      edit(gameDir, 'src/scripts.ts', (s) => `${s}\n// changed\n`);
      expect(reusableBuild(gameDir, [workDir])).toBeUndefined();
    },
  );

  it(
    "doesn't count the build of unsound code (built alongside the lint)",
    { timeout: 120_000 },
    async () => {
      const gameDir = copyGame();
      edit(gameDir, 'src/scripts.ts', (s) => `${s}\nexport const roll = () => Math.random();\n`);
      const report = await runQa({
        gameDir,
        layers: [staticLayer],
        workDir: join(tmpdir(), `qa-static-${n++}`),
      });
      expect(report.pass).toBe(false);
      expect(report.failures.every((f) => f.suspectedArea !== 'bundle')).toBe(true);
      expect(report.metrics.bundleKb).toBe(0);
    },
  );

  it('catches determinism and lockdown breaks in game code', async () => {
    const dir = copyGame();
    edit(
      dir,
      'src/scripts.ts',
      (s) =>
        `${s}\nexport const roll = () => Math.random() + Date.now();\nexport const leak = () => fetch('https://x.example');\n`,
    );
    const failures = await lintGame(dir);
    const text = failures.map((f) => `${f.suspectedArea} ${f.message}`).join('\n');
    expect(text).toMatch(/src\/scripts\.ts:\d+ .*context\.rng/);
    expect(text).toMatch(/context\.time/);
    expect(text).toMatch(/locked down/);
    expect(failures.every((f) => f.severity === 'blocker')).toBe(true);
  });

  it('catches template changes: test API flag, CSP, asset pack wiring, extra dependencies', () => {
    const dir = copyGame();
    edit(dir, 'vite.config.ts', (s) =>
      s
        .replace("JSON.stringify(mode === 'test')", 'JSON.stringify(true)')
        .replace('__SPARK_VIEW__: JSON.stringify(gameView()),', ''),
    );
    edit(dir, 'index.html', (s) =>
      s.replace(/<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/, ''),
    );
    edit(dir, 'src/main.ts', (s) =>
      s.replace("import assets from './asset-pack.json';\n", '').replace('assets, ', ''),
    );
    edit(dir, 'package.json', (s) =>
      s.replace(
        '"@sparkplay/sdk": "workspace:*"',
        '"@sparkplay/sdk": "workspace:*", "lodash": "4.17.21"',
      ),
    );
    const messages = checkTemplate(dir).map(
      (f) => `${f.severity} ${f.suspectedArea}: ${f.message}`,
    );
    expect(messages).toEqual([
      expect.stringMatching(/^blocker vite\.config\.ts: .*__SPARK_TEST__/),
      expect.stringMatching(/^major vite\.config\.ts: .*__SPARK_VIEW__/),
      expect.stringMatching(/^blocker index\.html: .*Content-Security-Policy/),
      expect.stringMatching(/^major src\/main\.ts: .*asset-pack\.json/),
      expect.stringMatching(/^blocker package\.json: .*lodash/),
    ]);
  });

  it('reports type errors with their file and line', { timeout: 60_000 }, () => {
    const dir = copyGame();
    edit(dir, 'src/scripts.ts', (s) => `${s}\nexport const oops: number = 'not a number';\n`);
    const failures = typecheckGame(dir);
    expect(failures[0]).toMatchObject({
      severity: 'major',
      suspectedArea: expect.stringMatching(/src\/scripts\.ts:\d+/) as string,
    });
    expect(failures[0]!.message).toMatch(/not assignable to type 'number'/);
  });

  it('type-checks without blocking and finds the same errors', { timeout: 60_000 }, async () => {
    const dir = copyGame();
    expect(await typecheckGameAsync(dir)).toEqual([]);
    edit(dir, 'src/scripts.ts', (s) => `${s}\nexport const oops: number = 'not a number';\n`);
    expect(await typecheckGameAsync(dir)).toEqual(typecheckGame(dir));
  });
});
