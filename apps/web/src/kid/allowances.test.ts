import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameSpec } from '@sparkplay/spec';
import { fakeBuilder } from '@/builds/fake';
import { BuildRunner } from '@/builds/runner';
import { localBundleStore } from '@/builds/store';
import { openDb, type Db } from '@/db/client';
import { builds, games } from '@/db/schema';
import { addKid, findOrCreateParent, recordConsent } from '@/family/family';
import { devEditClassifier } from '@/pixel/dev-classifier';
import { devPixelModel } from '@/pixel/dev-model';
import {
  askForMoreLaunches,
  decideAllowanceRequest,
  gameAllowance,
  launchAllowance,
  LIMITS,
  monthOf,
  pendingAllowanceRequests,
  resetsOn,
} from './allowances';
import { answerEdit, editChat } from './edits';
import { chat, createGame, launchGame, startSneakPeek, type Game } from './games';

const spec = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../../packages/spec/examples/dragon-star-dash.json'),
    'utf8',
  ),
) as GameSpec;

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

function runner() {
  const root = mkdtempSync(join(tmpdir(), 'ref-'));
  mkdirSync(join(root, 'dragon-star-dash', 'dist'), { recursive: true });
  mkdirSync(join(root, 'dragon-star-dash', 'src'), { recursive: true });
  writeFileSync(join(root, 'dragon-star-dash', 'dist', 'index.html'), 'game');
  writeFileSync(join(root, 'dragon-star-dash', 'src', 'manifest.json'), '{}');
  return new BuildRunner({
    db,
    builder: fakeBuilder({ referenceRoot: root }),
    store: localBundleStore(mkdtempSync(join(tmpdir(), 'bundles-'))),
  });
}

let n = 0;
async function family() {
  const parent = await findOrCreateParent(db, { email: `al${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  const kid = (await addKid(db, parent.id, { name: 'Ari', age: 8 })).kid!;
  return { parent, kid };
}

/** A game with a ready plan. */
async function plannedGame(kid: Awaited<ReturnType<typeof family>>['kid']): Promise<Game> {
  const game = await createGame(db, kid);
  await chat(db, kid, game, 'a dragon that flies', devPixelModel());
  await chat(db, kid, game, 'collect stars', devPixelModel());
  return game;
}

const reload = async (id: string) =>
  ((await db.select().from(games).where(eq(games.id, id))) as [Game])[0];

describe('launch allowance', () => {
  it('counts launches this month; failed builds do not count, building ones do', async () => {
    const { kid } = await family();
    const game = await createGame(db, kid);
    await db.insert(builds).values([
      { gameId: game.id, kind: 'launch', spec, status: 'passed' },
      { gameId: game.id, kind: 'launch', spec, status: 'failed' },
      { gameId: game.id, kind: 'sneak-peek', spec, status: 'passed' },
    ]);
    expect(await launchAllowance(db, kid.id)).toEqual({ used: 1, limit: 5, left: 4, asked: false });
    // Next month starts fresh.
    const next = resetsOn();
    expect((await launchAllowance(db, kid.id, next)).used).toBe(0);
    expect(monthOf(new Date('2026-11-30T23:59:59Z'))).toBe('2026-11');
    expect(resetsOn(new Date('2026-11-15T12:00:00Z')).toISOString()).toBe(
      '2026-12-01T00:00:00.000Z',
    );
  });

  it('out of launches: the kid asks once, the parent grants extra for the month', async () => {
    const { parent, kid } = await family();
    const filler = await createGame(db, kid);
    await db.insert(builds).values(
      Array.from({ length: LIMITS.launchesPerMonth }, () => ({
        gameId: filler.id,
        kind: 'launch' as const,
        spec,
        status: 'passed' as const,
      })),
    );
    const r = runner();
    let game = await plannedGame(kid);
    await startSneakPeek(db, r, game);
    await r.idle();
    game = await reload(game.id);
    expect(await launchGame(db, r, game)).toEqual({ outOfLaunches: true });

    expect(await askForMoreLaunches(db, kid.id, game.id)).toEqual({ ok: true });
    expect(await askForMoreLaunches(db, kid.id, game.id)).toEqual({ ok: true });
    const waiting = await pendingAllowanceRequests(db, parent.id);
    expect(waiting).toHaveLength(1);
    expect(waiting[0]).toMatchObject({ kidName: 'Ari', gameTitle: 'Star Quest', used: 5 });
    expect((await launchAllowance(db, kid.id)).asked).toBe(true);

    const other = await family();
    expect(
      (await decideAllowanceRequest(db, other.parent.id, waiting[0]!.id, true)).error,
    ).toBeDefined();
    expect(await decideAllowanceRequest(db, parent.id, waiting[0]!.id, true)).toEqual({ ok: true });
    expect(await launchAllowance(db, kid.id)).toMatchObject({
      limit: LIMITS.launchesPerMonth + LIMITS.extraPerGrant,
      left: LIMITS.extraPerGrant,
      asked: false,
    });
    expect((await launchGame(db, r, game)).build?.kind).toBe('launch');
    await r.idle();
  });

  it("can't ask while launches are left, and a declined request adds nothing", async () => {
    const { parent, kid } = await family();
    expect((await askForMoreLaunches(db, kid.id, undefined)).error).toMatch(/still have/);
    const filler = await createGame(db, kid);
    await db.insert(builds).values(
      Array.from({ length: LIMITS.launchesPerMonth }, () => ({
        gameId: filler.id,
        kind: 'launch' as const,
        spec,
        status: 'passed' as const,
      })),
    );
    await askForMoreLaunches(db, kid.id, undefined);
    const [request] = await pendingAllowanceRequests(db, parent.id);
    await decideAllowanceRequest(db, parent.id, request!.id, false);
    expect(await launchAllowance(db, kid.id)).toMatchObject({ left: 0, asked: false });
  });
});

describe('per-game allowance', () => {
  it(`stops sneak peeks after ${LIMITS.sneakPeeksPerGame}`, async () => {
    const { kid } = await family();
    const r = runner();
    const game = await plannedGame(kid);
    for (let i = 0; i < LIMITS.sneakPeeksPerGame; i++) {
      expect((await startSneakPeek(db, r, await reload(game.id))).build).toBeDefined();
      await r.idle();
    }
    expect((await gameAllowance(db, game.id)).sneakPeeks).toEqual({ used: 3, limit: 3, left: 0 });
    expect((await startSneakPeek(db, r, await reload(game.id))).error).toMatch(/all 3 sneak peeks/);
  });

  it(`stops edits after ${LIMITS.editsPerGame}`, async () => {
    const { kid } = await family();
    const game = await createGame(db, kid);
    await db
      .update(games)
      .set({ status: 'launched', launchSpec: spec })
      .where(eq(games.id, game.id));
    await db.insert(builds).values(
      Array.from({ length: LIMITS.editsPerGame }, () => ({
        gameId: game.id,
        kind: 'edit' as const,
        spec,
        status: 'passed' as const,
        request: 'x',
      })),
    );
    const launched = await reload(game.id);
    await editChat(db, kid, launched, 'make the music spooky', devEditClassifier());
    expect((await answerEdit(db, runner(), kid, launched, true)).error).toMatch(/all 5 changes/);
    expect((await gameAllowance(db, game.id)).edits.left).toBe(0);
  });
});
