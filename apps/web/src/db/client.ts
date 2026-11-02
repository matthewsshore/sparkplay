/**
 * Database client. Dev and tests use PGlite: in memory (tests) or in a local folder (dev,
 * `SPARKPLAY_DB_DIR`, default `.data/db`). Migrations from `drizzle/` run on open. A hosted
 * Postgres replaces this once the provider is chosen.
 */
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle, type PgliteDatabase } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from './schema';

export type Db = PgliteDatabase<typeof schema> & { $client: PGlite };

export const MIGRATIONS_DIR = join(import.meta.dirname, '../../drizzle');

/** Opens a database and applies migrations. No `dataDir` means in memory. */
export async function openDb(dataDir?: string): Promise<Db> {
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  return db;
}

let shared: Promise<Db> | undefined;

/** The app's database (one per server process). */
export function getDb(): Promise<Db> {
  shared ??= openDb(process.env.SPARKPLAY_DB_DIR ?? join(process.cwd(), '.data', 'db'));
  return shared;
}

export { schema };
