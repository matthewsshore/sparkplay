import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildLogLines, exportGames, keepFile, QUERIES, type Query } from './lib/export-games.ts';

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function put(path: string, text = 'x'): void {
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, text);
}

describe('pnpm export-games', () => {
  it('leaves out builds, dependencies and (unless asked) large art', () => {
    expect(keepFile('src/manifest.json', false)).toBe(true);
    expect(keepFile('report.json', false)).toBe(true);
    expect(keepFile('public/models/made/made-hero.glb', false)).toBe(false);
    expect(keepFile('public/models/made/made-hero.glb', true)).toBe(true);
    expect(keepFile('node_modules/x/index.js', true)).toBe(false);
    expect(keepFile('dist/index.html', true)).toBe(false);
  });

  it('keeps only build lines from the server log (others can hold sign-in details)', () => {
    const log =
      '[builds] using the real builder\n[auth] signed in a@b.c\n[build web-x] the production build';
    expect(buildLogLines(log)).toEqual([
      '[builds] using the real builder',
      '[build web-x] the production build',
    ]);
  });

  it('writes each game with its conversations, builds and files, and nothing about people', async () => {
    const root = mkdtempSync(join(tmpdir(), 'export-test-'));
    dirs.push(root);
    const repo = join(root, 'repo');
    const dataDir = join(root, 'data');
    put(join(repo, 'games/generated/web-abc/src/manifest.json'), '{}');
    put(join(repo, 'games/generated/web-abc/public/models/hero.glb'));
    put(join(repo, 'games/generated/spike/src/manifest.json'));
    put(join(repo, 'games/generated/.builds/web-abc/attempt-1/report.json'), '{"pass":false}');
    put(join(repo, 'games/generated/.builds/web-abc/attempt-1/code/scripts.ts'), 'export {}');
    put(join(repo, 'games/generated/.builds/web-abc/attempt-1/build-test/index.js'));
    put(join(repo, 'games/generated/.builds/web-abc/attempt-1/screenshots/start.png'));
    put(join(dataDir, 'bundles/g1/b1/source/manifest.json'), '{"title":"Bee"}');
    put(join(dataDir, 'bundles/g1/b1/dist/index.html'));
    const asked: string[] = [];
    const rows: Record<string, Record<string, unknown>[]> = {
      [QUERIES.games]: [{ id: 'g1', title: 'Bee' }],
      [QUERIES.builds]: [
        { id: 'b1', game_id: 'g1', status: 'passed' },
        { id: 'b2', game_id: 'g2' },
      ],
      [QUERIES.versions]: [{ id: 'v1', game_id: 'g1', bundle_key: 'g1/b1' }],
      [QUERIES.conversations]: [{ id: 'c1', game_id: 'g1', phase: 'design' }],
    };
    const query: Query = (sql) => {
      asked.push(sql);
      return Promise.resolve(rows[sql] ?? []);
    };
    const out = join(root, 'out');
    const summary = await exportGames({ query, repo, dataDir, out });

    expect(summary).toMatchObject({ games: 1, builds: 2, workFolders: 1, shippedSources: 1 });
    expect(asked.join(' ')).not.toMatch(/parents|kids|email|safety|activity/);
    const record = JSON.parse(readFileSync(join(out, 'games.json'), 'utf8')) as {
      games: { builds: unknown[]; conversations: unknown[]; versions: unknown[] }[];
    };
    expect(record.games[0]!.builds).toHaveLength(1);
    expect(record.games[0]!.conversations).toHaveLength(1);
    expect(existsSync(join(out, 'generated/web-abc/src/manifest.json'))).toBe(true);
    expect(existsSync(join(out, 'generated/web-abc/public/models/hero.glb'))).toBe(false);
    expect(existsSync(join(out, 'generated/spike'))).toBe(false);
    expect(existsSync(join(out, 'attempts/web-abc/attempt-1/report.json'))).toBe(true);
    expect(existsSync(join(out, 'attempts/web-abc/attempt-1/code/scripts.ts'))).toBe(true);
    expect(existsSync(join(out, 'attempts/web-abc/attempt-1/build-test'))).toBe(false);
    expect(existsSync(join(out, 'attempts/web-abc/attempt-1/screenshots'))).toBe(false);
    expect(existsSync(join(out, 'bundles/g1/b1/source/manifest.json'))).toBe(true);
    expect(existsSync(join(out, 'bundles/g1/b1/dist'))).toBe(false);
  });
});
