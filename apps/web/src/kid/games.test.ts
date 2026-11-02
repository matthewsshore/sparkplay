import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pixelTurn, startConversation } from '@sparkplay/pixel';
import { fakeBuilder } from '@/builds/fake';
import { BuildRunner } from '@/builds/runner';
import { localBundleStore } from '@/builds/store';
import { openDb, type Db } from '@/db/client';
import { games, safetyEvents } from '@/db/schema';
import { addKid, findOrCreateParent, recordConsent, type Kid } from '@/family/family';
import { choosePixelModel } from '@/pixel/model';
import { devPixelModel } from '@/pixel/dev-model';
import {
  buildForKid,
  chat,
  createGame,
  getDesign,
  getGame,
  latestVersion,
  launchGame,
  listGames,
  NEW_GAME_TITLE,
  startSneakPeek,
} from './games';

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

let n = 0;
async function newKid(age = 8): Promise<Kid> {
  const parent = await findOrCreateParent(db, { email: `k${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  return (await addKid(db, parent.id, { name: 'Ari', age })).kid!;
}

function runner() {
  const root = mkdtempSync(join(tmpdir(), 'ref-'));
  for (const game of [
    'dragon-star-dash',
    'fox-forest',
    'robo-rush',
    'bunny-garden-dash',
    'cat-vs-broccoli',
    'blank',
  ]) {
    mkdirSync(join(root, game, 'dist'), { recursive: true });
    mkdirSync(join(root, game, 'src'), { recursive: true });
    writeFileSync(join(root, game, 'dist', 'index.html'), game);
    writeFileSync(join(root, game, 'src', 'manifest.json'), '{}');
  }
  return new BuildRunner({
    db,
    builder: fakeBuilder({ referenceRoot: root }),
    store: localBundleStore(mkdtempSync(join(tmpdir(), 'bundles-'))),
  });
}

describe('dev Pixel model', () => {
  it('gets a game plan to ready in two messages, with valid patches', async () => {
    const model = devPixelModel();
    let state = startConversation(7);
    const first = await pixelTurn(state, 'a dragon who flies over the mountains', model);
    expect(first.calls).toBe(1);
    expect(first.state.draft.core.movement?.value).toBe('flying');
    expect(first.readiness.ready).toBe(false);
    state = first.state;
    const second = await pixelTurn(state, 'collect apples and dodge bees', model);
    expect(second.calls).toBe(1);
    expect(second.readiness.ready).toBe(true);
    expect(second.spec?.core.win.value).toEqual({ type: 'collect', target: 'apple', count: 20 });
    expect(second.spec?.flavor.hazards?.value).toEqual([{ name: 'bee' }]);
    expect(second.spec?.flavor.title?.value).toBe('Apple Quest');
    expect(second.assumptions.length).toBeGreaterThan(0);
  });

  it.each([
    ['a bunny that jumps on clouds', 'platformer'],
    ['a robot running through a city', 'auto-runner'],
    ['a cat in a garden', 'top-down'],
  ])('guesses movement for %j', async (idea, movement) => {
    const result = await pixelTurn(startConversation(9), idea, devPixelModel());
    expect(result.state.draft.core.movement?.value).toBe(movement);
  });

  it('makes words singular sensibly', async () => {
    const model = devPixelModel();
    const first = await pixelTurn(startConversation(9), 'a robot running', model);
    const second = await pixelTurn(first.state, 'collect batteries and dodge cones', model);
    expect(second.spec?.flavor.collectibles?.value).toEqual([{ name: 'battery', points: 1 }]);
    expect(second.spec?.flavor.hazards?.value).toEqual([{ name: 'cone' }]);
  });

  it('falls back to stars when it can not tell what to collect', async () => {
    const model = devPixelModel();
    const first = await pixelTurn(startConversation(9), 'a fox', model);
    const second = await pixelTurn(first.state, 'umm I dunno!!', model);
    expect(second.readiness.ready).toBe(true);
  });

  it('redirects violent words', async () => {
    const result = await pixelTurn(startConversation(9), 'a hero with a gun', devPixelModel());
    expect(result.safety).toBe('redirect');
    expect(result.state.draft.core.hero).toBeUndefined();
  });

  it('is used unless the real model is asked for and a key is set', () => {
    expect(choosePixelModel({ ANTHROPIC_API_KEY: 'k' }).name).toBe('dev');
    expect(choosePixelModel({ SPARKPLAY_PIXEL: 'real' }).name).toBe('dev');
    expect(
      choosePixelModel({ SPARKPLAY_PIXEL: 'real', SPARKPLAY_ANTHROPIC_API_KEY: 'k' }).name,
    ).toBe('real');
  });
});

describe("a kid's games", () => {
  it('create -> chat to ready -> sneak peek -> launch', async () => {
    const kid = await newKid(6);
    const r = runner();
    const game = await createGame(db, kid);
    expect(game.title).toBe(NEW_GAME_TITLE);
    const greeting = await getDesign(db, game);
    expect(greeting?.state.messages[0]?.text).toMatch(/Who should be the hero/);

    expect((await startSneakPeek(db, r, game)).error).toMatch(/more/);
    await chat(db, kid, game, 'a dragon that flies', devPixelModel());
    const reply = await chat(db, kid, game, 'collect stars and dodge clouds', devPixelModel());
    expect(reply.reply).toMatch(/what I need/);
    const design = await getDesign(db, game);
    expect(design?.readiness.ready).toBe(true);
    expect(design?.spec).toBeDefined();
    const [named] = await db.select().from(games).where(eq(games.id, game.id));
    expect(named!.title).toBe('Star Quest');

    expect((await launchGame(db, r, named!)).error).toMatch(/sneak peek first/);
    const peek = await startSneakPeek(db, r, named!);
    expect(peek.build?.kind).toBe('sneak-peek');
    await r.idle();
    const [afterPeek] = await db.select().from(games).where(eq(games.id, game.id));
    expect(afterPeek!.status).toBe('sneak-peek');
    expect((await latestVersion(db, afterPeek!))?.kind).toBe('sneak-peek');

    const launch = await launchGame(db, r, afterPeek!);
    expect(launch.build?.kind).toBe('launch');
    await r.idle();
    const [launched] = await db.select().from(games).where(eq(games.id, game.id));
    expect(launched!.status).toBe('launched');
    expect((await chat(db, kid, launched!, 'more stars', devPixelModel())).error).toMatch(
      /launched/,
    );
  });

  it('logs safety events from the conversation', async () => {
    const kid = await newKid();
    const game = await createGame(db, kid);
    await chat(db, kid, game, 'a hero with a knife, my email is ari@example.com', devPixelModel());
    const events = await db.select().from(safetyEvents).where(eq(safetyEvents.gameId, game.id));
    expect(events.map((e) => e.kind).sort()).toEqual(['personal-info', 'redirect']);
    expect(JSON.stringify(events)).not.toContain('ari@example.com');
    const design = await getDesign(db, game);
    expect(JSON.stringify(design?.state)).not.toContain('ari@example.com');
  });

  it('rejects empty and very long messages', async () => {
    const kid = await newKid();
    const game = await createGame(db, kid);
    expect((await chat(db, kid, game, '   ', devPixelModel())).error).toBeDefined();
    expect((await chat(db, kid, game, 'a'.repeat(501), devPixelModel())).error).toMatch(/fewer/);
  });

  it("a kid can't reach another kid's games or builds", async () => {
    const mine = await newKid();
    const theirs = await newKid();
    const r = runner();
    const game = await createGame(db, theirs);
    await chat(db, theirs, game, 'a bird that flies', devPixelModel());
    await chat(db, theirs, game, 'collect seeds', devPixelModel());
    const peek = await startSneakPeek(db, r, game);
    await r.idle();
    expect(await getGame(db, mine, game.id)).toBeUndefined();
    expect(await getGame(db, mine, 'not-a-uuid')).toBeUndefined();
    expect(await buildForKid(db, mine, peek.build!.id)).toBeUndefined();
    expect(await buildForKid(db, theirs, peek.build!.id)).toBeDefined();
    expect((await listGames(db, mine)).length).toBe(0);
    expect((await listGames(db, theirs)).map((g) => g.title)).toEqual(['Seed Quest']);
  });
});
