import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GameSpec } from '@sparkplay/spec';
import { fakeBuilder } from '@/builds/fake';
import { BuildRunner } from '@/builds/runner';
import { localBundleStore } from '@/builds/store';
import { TweakView } from '@/components/launched-view';
import { openDb, type Db } from '@/db/client';
import { conversations, games, safetyEvents } from '@/db/schema';
import type { EditClassifier } from '@sparkplay/pixel';
import { pixelChatCost } from '@/admin/admin';
import { addKid, findOrCreateParent, recordConsent, type Kid } from '@/family/family';
import { devEditClassifier, proposeChange } from '@/pixel/dev-classifier';
import { devPixelModel } from '@/pixel/dev-model';
import { answerEdit, editChat, getEditState } from './edits';
import { chat, createGame, launchGame, startSneakPeek, type Game } from './games';
import { playableVersions, restoreVersion } from './versions';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh() {} }), redirect: () => {} }));

const repo = join(import.meta.dirname, '../../../..');
const dragon = JSON.parse(
  readFileSync(join(repo, 'packages/spec/examples/dragon-star-dash.json'), 'utf8'),
) as GameSpec;

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

let n = 0;
async function launched(): Promise<{ kid: Kid; game: Game; r: BuildRunner }> {
  const parent = await findOrCreateParent(db, { email: `e${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  const kid = (await addKid(db, parent.id, { name: 'Ari', age: 10 })).kid!;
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
  await chat(db, kid, game, 'a dragon that flies', devPixelModel());
  await chat(db, kid, game, 'collect stars and dodge clouds', devPixelModel());
  await startSneakPeek(db, r, game);
  await r.idle();
  [game] = (await db.select().from(games).where(eq(games.id, game.id))) as [Game];
  await launchGame(db, r, game);
  await r.idle();
  [game] = (await db.select().from(games).where(eq(games.id, game.id))) as [Game];
  return { kid, game, r };
}

describe('dev edit classifier', () => {
  const classify = devEditClassifier();
  const ask = (request: string) => classify({ launch: dragon, current: dragon, request });

  it('tweaks are minor', async () => {
    const music = await ask('can the music be spooky');
    expect(music.category).toBe('minor');
    expect(music.proposed?.flavor.music?.value).toBe('spooky');
    expect((await ask('give me 5 lives')).proposed?.core.lose.value).toMatchObject({ lives: 5 });
    expect((await ask('make the dragon pink')).proposed?.core.hero.look?.value).toBe('pink');
  });

  it('new things are an extension', async () => {
    const owl = await ask('add an owl');
    expect(owl.category).toBe('extension');
    expect(owl.proposed?.flavor.enemies?.value).toEqual([{ name: 'owl', behavior: 'patrol' }]);
  });

  it('changing the locked core or a different game is a new game', async () => {
    expect((await ask('make the dragon walk and jump instead')).category).toBe('new-game');
    expect((await ask('make it a racing game')).category).toBe('new-game');
  });

  it('flags unsafe or franchise requests, and what it does not understand', async () => {
    expect((await ask('put mario in it')).category).toBe('flagged');
    expect((await ask('blorp the zibble')).category).toBe('flagged');
    expect(proposeChange(dragon, 'blorp')).toBeUndefined();
  });
});

describe('edits after launch', () => {
  it('propose -> yes -> edit build -> a new version the next edit builds on', async () => {
    const { kid, game, r } = await launched();
    const classify = devEditClassifier();
    const asked = await editChat(db, kid, game, 'make the music spooky', classify);
    expect(asked.outcome).toBe('proposed');
    const state = await getEditState(db, kid, game);
    expect(state?.pending).toMatchObject({ category: 'minor', request: 'make the music spooky' });

    expect((await answerEdit(db, r, kid, game, true)).building).toBe(true);
    await r.idle();
    const history = await playableVersions(db, game);
    expect(history[0]!.version).toMatchObject({ number: 3, kind: 'edit' });
    expect(history[0]!.version.spec.flavor.music?.value).toBe('spooky');
    const after = await getEditState(db, kid, game);
    expect(after?.pending).toBeUndefined();
    expect(after?.current.flavor.music?.value).toBe('spooky');

    // Going back is respected: the edit conversation follows the latest version.
    await restoreVersion(db, game, history[1]!.version.id);
    expect((await getEditState(db, kid, game))?.current.flavor.music?.value).not.toBe('spooky');
  });

  it('no drops the change', async () => {
    const { kid, game, r } = await launched();
    await editChat(db, kid, game, 'add an owl', devEditClassifier());
    expect((await answerEdit(db, r, kid, game, false)).building).toBe(false);
    expect((await getEditState(db, kid, game))?.pending).toBeUndefined();
    expect((await answerEdit(db, r, kid, game, true)).error).toMatch(/no change waiting/);
    expect((await playableVersions(db, game)).length).toBe(1);
  });

  it('steers a different game to "start a new game"', async () => {
    const { kid, game } = await launched();
    const result = await editChat(db, kid, game, 'make it a racing game', devEditClassifier());
    expect(result).toMatchObject({ outcome: 'new-game', newGameIdea: 'make it a racing game' });
  });

  it("adds up the classifier's cost on the edit conversation", async () => {
    const { kid, game } = await launched();
    const dev = devEditClassifier();
    const priced: EditClassifier = async (options) => ({ ...(await dev(options)), costUsd: 0.03 });
    await editChat(db, kid, game, 'make the music spooky', priced);
    await editChat(db, kid, game, 'add an owl', priced);
    const rows = await db.select().from(conversations).where(eq(conversations.gameId, game.id));
    expect(rows.find((r) => r.phase === 'edit')!.costUsd).toBeCloseTo(0.06);
    expect((await pixelChatCost(db, 'edit')).totalUsd).toBeGreaterThanOrEqual(0.06);
  });

  it('logs flagged requests and refuses edits before launch', async () => {
    const { kid, game } = await launched();
    await editChat(db, kid, game, 'put pokemon in it', devEditClassifier());
    const events = await db.select().from(safetyEvents).where(eq(safetyEvents.gameId, game.id));
    expect(events.map((e) => e.kind)).toContain('flag');
    const draft = await createGame(db, kid);
    expect((await editChat(db, kid, draft, 'spooky music', devEditClassifier())).error).toMatch(
      /launched/,
    );
  });
});

describe('TweakView (screen 7)', () => {
  const base = {
    game: { id: 'g1', title: 'Star Quest' },
    editsLeft: 4,
    editsLimit: 5,
    launchesLeft: 3,
    messages: [{ from: 'kid' as const, text: 'add an owl' }],
  };

  it('shows the kind of change and asks yes or no', () => {
    const html = renderToStaticMarkup(
      <TweakView {...base} pending={{ category: 'extension', summary: 'enemies: added owl' }} />,
    );
    expect(html).toContain('Tweaking Star Quest');
    expect(html).toContain('4 of 5 edits left');
    expect(html).toContain('New stuff');
    expect(html).toContain('enemies: added owl');
    expect(html).toContain('Yes, do it!');
    expect(html).toContain('No thanks');
  });

  it('offers a new game that brings the hero along', () => {
    const html = renderToStaticMarkup(
      <TweakView
        {...base}
        newGame={{ idea: 'a racing game', carry: [{ label: 'Your dragon', color: '#5b8cff' }] }}
      />,
    );
    expect(html).toContain('Bring these with you');
    expect(html).toContain('Your dragon');
    expect(html).toContain('value="a racing game"');
    expect(html).toContain('Keep tweaking this one');
    expect(html).toContain('uses 1 of your 3 launches');
  });

  it('shows progress while building, then the new version', () => {
    const building = renderToStaticMarkup(
      <TweakView {...base} activeBuild={{ id: 'b1', kind: 'edit' }} />,
    );
    expect(building).toContain('data-testid="build-progress"');
    expect(building).not.toContain('name="message"');
    expect(renderToStaticMarkup(<TweakView {...base} justBuilt />)).toContain(
      'Play the new version',
    );
  });
});
