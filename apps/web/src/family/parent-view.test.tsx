import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { fakeBuilder } from '@/builds/fake';
import { BuildRunner } from '@/builds/runner';
import { localBundleStore } from '@/builds/store';
import { planSummary } from '@sparkplay/pixel';
import { GameView } from '@/components/game-view';
import { openDb, type Db } from '@/db/client';
import { games, safetyEvents } from '@/db/schema';
import { chat, createGame, launchGame, startSneakPeek, type Game } from '@/kid/games';
import { devPixelModel } from '@/pixel/dev-model';
import { addKid, findOrCreateParent, recordConsent } from './family';
import {
  decideLaunch,
  familyOverview,
  kidGamesForParent,
  pendingLaunches,
  recentGames,
  safetySummary,
  setApproveLaunches,
} from './parent-view';
import { readyByChat } from '@/kid/ready-plan.test-helper';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh() {} }), redirect: () => {} }));

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

let n = 0;
/** A family whose kid has a game with a sneak peek, ready to launch. */
async function peeked() {
  const parent = await findOrCreateParent(db, { email: `pv${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  const kid = (await addKid(db, parent.id, { name: 'Ari', age: 8 })).kid!;
  const root = mkdtempSync(join(tmpdir(), 'ref-'));
  mkdirSync(join(root, 'dragon-star-dash', 'dist'), { recursive: true });
  mkdirSync(join(root, 'dragon-star-dash', 'src'), { recursive: true });
  writeFileSync(join(root, 'dragon-star-dash', 'dist', 'index.html'), 'game');
  writeFileSync(join(root, 'dragon-star-dash', 'src', 'manifest.json'), '{}');
  const r = new BuildRunner({
    db,
    builder: fakeBuilder({ referenceRoot: root }),
    store: localBundleStore(mkdtempSync(join(tmpdir(), 'bundles-'))),
  });
  let game = await createGame(db, kid);
  await readyByChat(db, kid, game, ['a dragon that flies', 'collect stars']);
  await startSneakPeek(db, r, game);
  await r.idle();
  const reload = async () =>
    ((await db.select().from(games).where(eq(games.id, game.id))) as [Game])[0];
  game = await reload();
  return { parent, kid, game, r, reload };
}

describe('launch approvals', () => {
  it('launches straight away when approvals are off (the default)', async () => {
    const { game, r, reload } = await peeked();
    expect((await launchGame(db, r, game)).build?.kind).toBe('launch');
    await r.idle();
    expect((await reload()).status).toBe('launched');
  });

  it('waits for the parent, who can approve', async () => {
    const { parent, game, r, reload } = await peeked();
    await setApproveLaunches(db, parent.id, true);
    expect(await launchGame(db, r, game)).toEqual({ waiting: true });
    expect((await reload()).launchRequestedAt).toBeInstanceOf(Date);
    const waiting = await pendingLaunches(db, parent.id);
    expect(waiting).toMatchObject([{ gameId: game.id, title: 'Star Quest', kidName: 'Ari' }]);

    expect(await decideLaunch(db, r, parent.id, game.id, true)).toEqual({ ok: true });
    await r.idle();
    const after = await reload();
    expect(after.status).toBe('launched');
    expect(after.launchRequestedAt).toBeNull();
    expect(await pendingLaunches(db, parent.id)).toEqual([]);
  });

  it('a parent can decline, and only decides for their own kids', async () => {
    const { parent, game, r, reload } = await peeked();
    const other = await peeked();
    await setApproveLaunches(db, parent.id, true);
    await launchGame(db, r, game);
    expect((await decideLaunch(db, r, other.parent.id, game.id, true)).error).toMatch(
      /not waiting/,
    );
    expect(await decideLaunch(db, r, parent.id, game.id, false)).toEqual({ ok: true });
    const after = await reload();
    expect(after.status).toBe('sneak-peek');
    expect(after.launchRequestedAt).toBeNull();
  });

  it('the kid sees that a grown-up needs to say OK', () => {
    const html = renderToStaticMarkup(
      <GameView
        game={{ id: 'g', title: 'Star Quest', status: 'sneak-peek' }}
        messages={[]}
        plan={planSummary({ specVersion: 1, core: {}, flavor: {}, notes: [] })}
        ready
        thumb={{ seed: 'g' }}
        sneakPeekKey="g/b"
        launchWaiting
        allowance={{
          sneakPeeksLeft: 2,
          launchesLeft: 4,
          launchLimit: 5,
          asked: false,
          resetsOn: 'December 1',
        }}
      />,
    );
    expect(html).toContain('Waiting for a grown-up to say OK!');
    expect(html).not.toContain('Launch full game');
  });
});

describe("a parent's view of games", () => {
  it("lists a kid's games with build history; other parents see nothing", async () => {
    const { parent, kid, game } = await peeked();
    const other = await peeked();
    const list = await kidGamesForParent(db, parent.id, kid.id);
    expect(list).toHaveLength(1);
    expect(list![0]).toMatchObject({ kidName: 'Ari', versions: 1 });
    expect(list![0]!.game.id).toBe(game.id);
    expect(list![0]!.builds.map((b) => [b.kind, b.status])).toEqual([['sneak-peek', 'passed']]);
    expect(await kidGamesForParent(db, other.parent.id, kid.id)).toBeUndefined();
  });
});

describe('parent dashboard data', () => {
  it("summarizes each kid, the family's recent games and the week's safety events", async () => {
    const { parent, kid, game, r } = await peeked();
    await launchGame(db, r, game);
    await r.idle();
    const [overview] = await familyOverview(db, parent.id);
    expect(overview).toMatchObject({
      name: 'Ari',
      age: 8,
      games: 1,
      launched: 1,
      launchesUsed: 1,
      launchesLimit: 5,
    });
    const recent = await recentGames(db, parent.id);
    expect(recent.map((g) => [g.title, g.kidName, g.status])).toEqual([
      ['Star Quest', 'Ari', 'launched'],
    ]);
    await chat(db, kid, game, 'my email is ari@example.com', devPixelModel());
    const week = new Date(Date.now() - 7 * 86_400_000);
    expect(await safetySummary(db, parent.id, week)).toEqual([{ kind: 'personal-info', count: 1 }]);
    // Wellbeing flags stay out of the parent's count until the lawyer decides (G6); others count.
    await db.insert(safetyEvents).values([
      { kidId: kid.id, gameId: game.id, kind: 'flag', detail: 'wellbeing', turn: 2 },
      { kidId: kid.id, gameId: game.id, kind: 'refuse', detail: 'not allowed', turn: 3 },
    ]);
    const kinds = await safetySummary(db, parent.id, week);
    expect(kinds.map((k) => k.kind).sort()).toEqual(['personal-info', 'refuse']);
    const other = await peeked();
    expect(await safetySummary(db, other.parent.id, week)).toEqual([]);
    expect(await recentGames(db, other.parent.id)).toHaveLength(1);
  });
});
