/**
 * Database client. Dev and tests use PGlite: in memory (tests) or in a local folder (dev,
 * `SPARKPLAY_DB_DIR`, default `.data/db`). Migrations from `drizzle/` run on open. A hosted
 * Postgres replaces this once the provider is chosen.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle, type PgliteDatabase } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { singleton } from '@/singleton';
import * as schema from './schema';

export type Db = PgliteDatabase<typeof schema> & { $client: PGlite };

/**
 * The web app's folder: the working directory under Next.js, `apps/web` from the repo root
 * (Vitest). `import.meta.dirname` isn't available once Next bundles the server.
 */
export const APP_DIR = existsSync(join(process.cwd(), 'drizzle.config.ts'))
  ? process.cwd()
  : join(process.cwd(), 'apps', 'web');

export const MIGRATIONS_DIR = join(APP_DIR, 'drizzle');

/** Opens a database and applies migrations. No `dataDir` means in memory. */
export async function openDb(dataDir?: string): Promise<Db> {
  // PGlite makes its own folder but not the ones above it (a fresh checkout has no `.data`).
  if (dataDir) mkdirSync(dirname(dataDir), { recursive: true });
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  return db;
}

/** The app's database (one per server process). */
export function getDb(): Promise<Db> {
  return singleton('db', () =>
    openDb(process.env.SPARKPLAY_DB_DIR ?? join(APP_DIR, '.data', 'db')),
  );
}

export { schema };
