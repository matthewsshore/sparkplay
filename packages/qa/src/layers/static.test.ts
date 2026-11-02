import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runQa } from '../run.js';
import { checkTemplate, lintGame, staticLayer, typecheckGame } from './static.js';

const repo = join(import.meta.dirname, '..', '..', '..', '..');
const copies: string[] = [];
afterAll(() => {
  for (const dir of copies) rmSync(dir, { recursive: true, force: true });
});
let n = 0;

/** A copy of a reference game inside the workspace (so it resolves @sparkplay/sdk). */
function copyGame(name = 'dragon-star-dash'): string {
  // Same depth as real games, so tsconfig "extends" and node_modules links still resolve.
  const dir = join(repo, 'games', 'reference', `.qa-test-${name}-${process.pid}-${n++}`);
  copies.push(dir);
  cpSync(join(repo, 'games', 'reference', name), dir, {
    recursive: true,
    filter: (p) => !/node_modules|dist|\.qa/.test(p.slice(repo.length)),
  });
  cpSync(join(repo, 'games', 'reference', name, 'node_modules'), join(dir, 'node_modules'), {
    recursive: true,
    verbatimSymlinks: true,
  });
  return dir;
}
const edit = (dir: string, file: string, change: (s: string) => string) =>
  writeFileSync(join(dir, file), change(readFileSync(join(dir, file), 'utf8')));

describe('static layer', () => {
  it(
    'passes a reference game end to end (lint, types, template, build, size)',
    { timeout: 120_000 },
    async () => {
      const report = await runQa({
        gameDir: copyGame(),
        layers: [staticLayer],
        workDir: join(tmpdir(), `qa-static-${n}`),
      });
      expect(report.failures).toEqual([]);
      expect(report.pass).toBe(true);
      expect(report.metrics.bundleKb).toBeGreaterThan(200);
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
      s.replace("JSON.stringify(mode === 'test')", 'JSON.stringify(true)'),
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
});
