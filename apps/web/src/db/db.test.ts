import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { eq, getTableName } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameSpec } from '@sparkplay/spec';
import { MIGRATIONS_DIR, openDb, schema, type Db } from './client';

const { parents, kids, games, builds, versions, conversations, safetyEvents } = schema;
const spec = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../../packages/spec/examples/dragon-star-dash.json'),
    'utf8',
  ),
) as GameSpec;

const TABLES = (Object.values(schema) as unknown[]).filter(
  (t): t is PgTable => t instanceof PgTable,
);

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

async function family() {
  const [parent] = await db
    .insert(parents)
    .values({ email: `p${crypto.randomUUID()}@example.test`, displayName: 'Sam' })
    .returning();
  const [kid] = await db
    .insert(kids)
    .values({ parentId: parent!.id, name: 'Ari', age: 8 })
    .returning();
  const [game] = await db
    .insert(games)
    .values({ kidId: kid!.id, title: 'Dragon Star Dash' })
    .returning();
  return { parent: parent!, kid: kid!, game: game! };
}

/** Postgres error code of a failed query (Drizzle wraps the driver's error). */
async function pgCode(query: Promise<unknown>): Promise<string | undefined> {
  try {
    await query;
  } catch (error) {
    const e = error as { code?: string; cause?: { code?: string } };
    return e.cause?.code ?? e.code;
  }
  return undefined;
}

describe('database', () => {
  it('migrations create every table in the schema', async () => {
    const tables = TABLES.map((t) => getTableName(t)).sort();
    const result = await db.$client.query<{ tablename: string }>(
      "select tablename from pg_tables where schemaname = 'public' order by tablename",
    );
    expect(result.rows.map((r) => r.tablename)).toEqual(tables);
    expect(tables).toEqual([
      'activity_events',
      'allowance_requests',
      'builds',
      'conversations',
      'games',
      'kids',
      'maker_credits',
      'model_spend',
      'parents',
      'prompt_runs',
      'prompt_versions',
      'safety_events',
      'versions',
      'worlds',
    ]);
  });

  it('stores a game through build, version, conversation and safety event', async () => {
    const { kid, game } = await family();
    const [build] = await db
      .insert(builds)
      .values({ gameId: game.id, kind: 'launch', spec, status: 'passed', costUsd: 0.42 })
      .returning();
    await db.insert(versions).values({
      gameId: game.id,
      number: 1,
      kind: 'launch',
      spec,
      buildId: build!.id,
      bundleKey: 'g/1',
    });
    const [conversation] = await db
      .insert(conversations)
      .values({ gameId: game.id, phase: 'design', state: { version: 1, turns: 3 } })
      .returning();
    await db.insert(safetyEvents).values({
      kidId: kid.id,
      gameId: game.id,
      conversationId: conversation!.id,
      kind: 'personal-info',
      detail: "Removed from the kid's message: email",
      turn: 2,
    });

    const [stored] = await db.select().from(versions).where(eq(versions.gameId, game.id));
    expect(stored!.spec.core.movement.value).toBe('flying');
    expect(stored!.createdAt).toBeInstanceOf(Date);
    const [event] = await db.select().from(safetyEvents).where(eq(safetyEvents.kidId, kid.id));
    expect(event!.reviewedAt).toBeNull();
  });

  it('kids must be 5 to 12', async () => {
    const { parent } = await family();
    expect(
      await pgCode(db.insert(kids).values({ parentId: parent.id, name: 'Too young', age: 3 })),
    ).toBe(
      '23514', // check_violation
    );
    expect(
      await pgCode(db.insert(kids).values({ parentId: parent.id, name: 'Old', age: 13 })),
    ).toBe('23514');
  });

  it('version numbers are unique per game, and emails per parent', async () => {
    const { parent, game } = await family();
    const version = {
      gameId: game.id,
      number: 1,
      kind: 'sneak-peek' as const,
      spec,
      bundleKey: 'g/1',
    };
    await db.insert(versions).values(version);
    expect(await pgCode(db.insert(versions).values(version))).toBe('23505'); // unique_violation
    expect(
      await pgCode(db.insert(parents).values({ email: parent.email, displayName: 'Again' })),
    ).toBe('23505');
  });

  it("deleting a parent deletes their kids, games and the kids' data", async () => {
    const { parent, kid, game } = await family();
    await db.insert(builds).values({ gameId: game.id, kind: 'sneak-peek', spec });
    await db.insert(safetyEvents).values({ kidId: kid.id, kind: 'flag', detail: 'checked' });
    await db.delete(parents).where(eq(parents.id, parent.id));
    expect(await db.select().from(kids).where(eq(kids.id, kid.id))).toEqual([]);
    expect(await db.select().from(games).where(eq(games.id, game.id))).toEqual([]);
    expect(await db.select().from(builds).where(eq(builds.gameId, game.id))).toEqual([]);
    expect(await db.select().from(safetyEvents).where(eq(safetyEvents.kidId, kid.id))).toEqual([]);
  });

  it('a game started from another keeps going when the original is deleted', async () => {
    const { kid, game } = await family();
    const [spinoff] = await db
      .insert(games)
      .values({ kidId: kid.id, title: 'Dragon Racers', startedFrom: game.id })
      .returning();
    await db.delete(games).where(eq(games.id, game.id));
    const [after] = await db.select().from(games).where(eq(games.id, spinoff!.id));
    expect(after!.startedFrom).toBeNull();
  });

  it('every foreign key has a delete rule', () => {
    for (const table of TABLES)
      for (const fk of getTableConfig(table).foreignKeys)
        expect(fk.onDelete, `${getTableName(table)}: ${fk.getName()}`).toMatch(/cascade|set null/);
  });

  it('the committed migrations match the schema (run db:generate after changing it)', () => {
    const app = join(import.meta.dirname, '../..');
    // drizzle-kit only takes an output folder relative to the working directory.
    mkdirSync(join(app, '.data'), { recursive: true });
    const out = mkdtempSync(join(app, '.data', 'drizzle-check-'));
    try {
      cpSync(MIGRATIONS_DIR, out, { recursive: true });
      const before = readdirSync(out).sort();
      const output = execFileSync(
        'pnpm',
        ['exec', 'drizzle-kit', 'generate', '--dialect', 'postgresql'].concat([
          '--schema',
          './src/db/schema.ts',
          '--out',
          relative(app, out),
        ]),
        { cwd: app, encoding: 'utf8', stdio: 'pipe' },
      );
      expect(output).toContain('No schema changes');
      expect(readdirSync(out).sort()).toEqual(before);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }, 60_000);
});

describe('opening a database on disk', () => {
  it('works on a fresh checkout, where the folders above it do not exist yet', async () => {
    const root = mkdtempSync(join(tmpdir(), 'spark-db-'));
    try {
      const fresh = await openDb(join(root, '.data', 'db'));
      expect(await fresh.select().from(schema.parents)).toEqual([]);
      await (fresh.$client as { close(): Promise<void> }).close();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
