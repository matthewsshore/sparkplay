import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pixelTurn, startConversation } from '@sparkplay/pixel';
import { fakeBuilder } from '@/builds/fake';
import { BuildRunner } from '@/builds/runner';
import { localBundleStore } from '@/builds/store';
import { openDb, type Db } from '@/db/client';
import { builds, conversations, games, modelSpend, safetyEvents } from '@/db/schema';
import { addKid, findOrCreateParent, recordConsent, type Kid } from '@/family/family';
import { choosePixelModel, measured } from '@/pixel/model';
import type { TextModel } from '@sparkplay/pixel';
import type { GameSpec } from '@sparkplay/spec';
import { pixelChatCost } from '@/admin/admin';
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
  carriedOver,
  startSneakPeek,
} from './games';
import { readyByChat } from './ready-plan.test-helper';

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
  it('fills the plan from two messages with valid patches, and asks what is next', async () => {
    const model = devPixelModel();
    let state = startConversation(7);
    const first = await pixelTurn(state, 'a dragon who flies over the mountains', model);
    expect(first.calls).toBe(1);
    expect(first.state.draft.core.movement).toMatchObject({ value: 'flying', source: 'kid' });
    expect(first.readiness.ready).toBe(false);
    state = first.state;
    const second = await pixelTurn(state, 'collect apples and dodge bees', model);
    expect(second.calls).toBe(1);
    const { core, flavor } = second.state.draft;
    expect(core.win?.value).toEqual({ type: 'collect', target: 'apple', count: 20 });
    expect(flavor.hazards).toMatchObject({ value: [{ name: 'bee' }], source: 'kid' });
    expect(flavor.title?.value).toBe('Apple Quest');
    // The look is the kid's to pick, then pictures of their dragon and their world.
    expect(second.readiness.missing.map((m) => m.field)).toEqual([
      'journey.style',
      'journey.hero',
      'journey.place',
    ]);
    expect(second.reply).toMatch(/What should it look like/);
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
    expect(second.state.draft.flavor.collectibles?.value).toEqual([{ name: 'battery', points: 1 }]);
    expect(second.state.draft.flavor.hazards?.value).toEqual([{ name: 'cone' }]);
  });

  it('falls back to stars, and leaves the kind of game to ask when the words say none', async () => {
    const model = devPixelModel();
    const first = await pixelTurn(startConversation(9), 'a fox', model);
    expect(first.readiness.missing[0]?.field).toBe('journey.kind');
    expect(first.reply).toMatch(/jumping, running, flying or exploring/);
    const second = await pixelTurn(first.state, 'umm I dunno!!', model);
    expect(second.state.draft.core.win?.value).toMatchObject({ target: 'star' });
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
    expect(greeting?.state.messages[0]?.text).toMatch(/Tell me a little bit about the game/);

    expect((await startSneakPeek(db, r, game)).error).toMatch(/more/);
    // The idea in two messages, a look, and pictures of the dragon and its world.
    await readyByChat(db, kid, game);
    const design = await getDesign(db, game);
    expect(design?.readiness.ready).toBe(true);
    expect(design?.spec).toBeDefined();
    const [named] = await db.select().from(games).where(eq(games.id, game.id));
    expect(named!.title).toBe('Star Quest');

    expect((await launchGame(db, r, named!)).error).toMatch(/check your plan/);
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
    await readyByChat(db, theirs, game, ['a bird that flies', 'collect seeds']);
    const peek = await startSneakPeek(db, r, game);
    await r.idle();
    expect(await getGame(db, mine, game.id)).toBeUndefined();
    expect(await getGame(db, mine, 'not-a-uuid')).toBeUndefined();
    expect(await buildForKid(db, mine, peek.build!.id)).toBeUndefined();
    expect(await buildForKid(db, theirs, peek.build!.id)).toBeDefined();
    expect((await listGames(db, mine)).length).toBe(0);
    expect((await listGames(db, theirs)).map((g) => g.title)).toEqual(['Seed Quest']);
  });

  it('records the prompt version used and adds up what Pixel cost', async () => {
    const kid = await newKid();
    const game = await createGame(db, kid);
    const dev = devPixelModel();
    // A model whose answers carry their cost, like the real client's.
    const priced: TextModel = {
      async generate(request) {
        return { ...(await dev.generate(request)), costUsd: 0.01 };
      },
    };
    await chat(db, kid, game, 'a dragon that flies', priced, { promptVersion: 3 });
    await chat(db, kid, game, 'collect stars', priced, { promptVersion: 3 });
    const [row] = await db.select().from(conversations).where(eq(conversations.gameId, game.id));
    expect(row!.promptVersion).toBe(3);
    expect(row!.costUsd).toBeCloseTo(0.02);
    await chat(db, kid, game, 'more stars please', devPixelModel());
    const [after] = await db.select().from(conversations).where(eq(conversations.gameId, game.id));
    expect(after!.promptVersion).toBeNull();
    expect(after!.costUsd).toBeCloseTo(0.02);
    // Each priced turn is in the month's spend log, as Pixel's; the free one isn't.
    const logged = await db.select().from(modelSpend).where(eq(modelSpend.gameId, game.id));
    expect(logged.map((r) => r.source)).toEqual(['pixel', 'pixel']);
    expect(logged.reduce((n, r) => n + r.usd, 0)).toBeCloseTo(0.02);
    const total = await pixelChatCost(db);
    expect(total.totalUsd).toBeGreaterThanOrEqual(0.02);
    expect(total.conversations).toBeGreaterThan(0);
  });

  it('measured() adds up reported costs and ignores missing ones', async () => {
    const answers = [{ text: 'a', costUsd: 0.5 }, { text: 'b' }, { text: 'c', costUsd: 0.25 }];
    let i = 0;
    const meter = measured({ generate: () => Promise.resolve(answers[i++]!) });
    for (let n = 0; n < 3; n++) await meter.model.generate({ system: '', messages: [] });
    expect(meter.cost()).toBeCloseTo(0.75);
  });

  it("a new game from a big change brings the hero, world and sounds as the kid's ideas", async () => {
    const spec = JSON.parse(
      readFileSync(
        join(import.meta.dirname, '../../../../packages/spec/examples/dragon-star-dash.json'),
        'utf8',
      ),
    ) as GameSpec;
    const carried = carriedOver(spec);
    expect(carried.core.hero?.role?.value).toBe(spec.core.hero.role.value);
    expect(carried.core.hero?.name).toEqual({ value: 'Ember', source: 'kid', locked: false });
    expect(carried.core.movement).toBeUndefined();
    expect(carried.flavor.setting?.value).toBe(spec.flavor.setting?.value);
    expect(carried.flavor.music?.source).toBe('kid');
    const kid = await newKid();
    const game = await createGame(db, kid, { carry: spec });
    const design = await getDesign(db, game);
    expect(design?.state.draft.core.hero?.name?.value).toBe('Ember');
    expect(design?.readiness.ready).toBe(false);
  });
});

describe('after a failed build', () => {
  it('"Try again" builds exactly what failed, even if the plan has changed since', async () => {
    const kid = await newKid();
    const game = await createGame(db, kid);
    // A launch that failed QA, with its plan saved; the game's plan itself isn't ready now.
    const spec = JSON.parse(
      readFileSync(
        join(import.meta.dirname, '../../../../packages/spec/examples/dragon-star-dash.json'),
        'utf8',
      ),
    ) as GameSpec;
    await db.insert(builds).values({ gameId: game.id, kind: 'launch', status: 'failed', spec });
    expect((await getDesign(db, game))?.readiness.ready).toBe(false);
    const r = runner();
    const retry = await launchGame(db, r, game);
    expect(retry.error).toBeUndefined();
    expect(retry.build?.kind).toBe('launch');
    const [again] = await db.select().from(builds).where(eq(builds.id, retry.build!.id));
    expect(again?.spec).toEqual(spec);
    await r.idle();
  });
});
