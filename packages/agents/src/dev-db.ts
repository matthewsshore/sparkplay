/**
 * Reads the web app's dev database (PGlite in `apps/web/.data/db`, or `SPARKPLAY_DB_DIR`) for
 * agents' dry runs. The app keeps the database open, so this reads a copy (PGlite recovers it like
 * after a crash), the same way `pnpm export-games` does, and never writes to the real one.
 * PGlite comes from the web app's own dependencies.
 */
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Query } from './trust-and-safety.js';

interface PGliteLike {
  query: (sql: string) => Promise<{ rows: Record<string, unknown>[] }>;
  exec: (sql: string) => Promise<unknown>;
  close: () => Promise<void>;
}

/** The PGlite class the web app uses (`dir` undefined: in memory). */
export async function loadPGlite(repo: string): Promise<new (dir?: string) => PGliteLike> {
  const require = createRequire(join(repo, 'apps', 'web', 'package.json'));
  const mod = (await import(require.resolve('@electric-sql/pglite'))) as {
    PGlite: new (dir?: string) => PGliteLike;
  };
  return mod.PGlite;
}

export function devDbDir(repo: string, env: Record<string, string | undefined> = process.env) {
  return env.SPARKPLAY_DB_DIR ?? join(repo, 'apps', 'web', '.data', 'db');
}

/** Runs `use` against a copy of the dev database; undefined when there is no database yet. */
export async function withDevDbCopy<T>(
  repo: string,
  dbDir: string,
  use: (query: Query) => Promise<T>,
): Promise<T | undefined> {
  if (!existsSync(dbDir)) return undefined;
  const work = mkdtempSync(join(tmpdir(), 'sparkplay-agent-db-'));
  try {
    cpSync(dbDir, join(work, 'db'), { recursive: true });
    const PGlite = await loadPGlite(repo);
    const db = new PGlite(join(work, 'db'));
    try {
      return await use(async (sql) => (await db.query(sql)).rows);
    } finally {
      await db.close();
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
