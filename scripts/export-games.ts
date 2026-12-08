/**
 * `pnpm export-games [--out <file.tar.gz>] [--with-models]`
 *
 * Packs every game kids made on this server (the Pixel conversations, specs, designs, builds with
 * their QA reports, and the games' files) into one file, to measure and fix the builder and QA on
 * real games (`scripts/lib/export-games.ts` lists what goes in; no names, emails or ages). Run it
 * on the server: `cd ~/sparkplay && pnpm export-games`, then copy the file to your computer
 * (`scp root@<server>:/home/sparkplay/sparkplay/sparkplay-games-<date>.tar.gz .`).
 *
 * Safe while the app runs: it reads a copy of the database. Large art and sound files stay out
 * unless `--with-models` (about 10 MB more per game).
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { exportGames } from './lib/export-games.ts';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { out: { type: 'string' }, 'with-models': { type: 'boolean' } },
  strict: true,
});

const repo = join(import.meta.dirname, '..');
const appDir = join(repo, 'apps', 'web');
const dataDir = join(appDir, '.data');
const dbDir = process.env.SPARKPLAY_DB_DIR ?? join(dataDir, 'db');
const date = new Date().toISOString().slice(0, 10);
const outFile = resolve(values.out ?? `sparkplay-games-${date}.tar.gz`);

// The app keeps the database open, so read a copy (PGlite recovers it like after a crash).
const work = mkdtempSync(join(tmpdir(), 'sparkplay-export-'));
try {
  cpSync(dbDir, join(work, 'db'), { recursive: true });
  const require = createRequire(join(appDir, 'package.json'));
  const { PGlite } = (await import(require.resolve('@electric-sql/pglite'))) as {
    PGlite: new (dir: string) => {
      query: (sql: string) => Promise<{ rows: Record<string, unknown>[] }>;
      close: () => Promise<void>;
    };
  };
  const db = new PGlite(join(work, 'db'));
  const folder = join(work, basename(outFile).replace(/\.tar\.gz$/, ''));
  const summary = await exportGames({
    query: async (sql) => (await db.query(sql)).rows,
    repo,
    dataDir,
    out: folder,
    withModels: values['with-models'] ?? false,
  });
  await db.close();
  const tar = spawnSync('tar', ['-czf', outFile, '-C', dirname(folder), basename(folder)], {
    stdio: 'inherit',
  });
  if (tar.status !== 0) throw new Error('tar failed');
  const mb = (statSync(outFile).size / 1e6).toFixed(1);
  console.log(
    `${summary.games} games, ${summary.builds} builds, ${summary.conversations} conversations, ` +
      `${summary.workFolders} builder folders, ${summary.shippedSources} shipped versions`,
  );
  console.log(`Wrote ${outFile} (${mb} MB)`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
