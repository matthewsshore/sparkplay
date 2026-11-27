import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { fakeBuilder } from '@/builds/fake';
import { BuildRunner, requestBuild } from '@/builds/runner';
import { localBundleStore } from '@/builds/store';
import { LaunchedView } from '@/components/launched-view';
import { tweakSuggestions } from './words';
import type { GameSpec } from '@sparkplay/spec';
import { bundleUrl } from '@/components/game-frame';
import { openDb, type Db } from '@/db/client';
import { builds, games } from '@/db/schema';
import { addKid, findOrCreateParent, recordConsent } from '@/family/family';
import { createGame, getDesign, launchGame, startSneakPeek, type Game } from './games';
import { playableVersions, restoreVersion, versionLabel } from './versions';
import { readyByChat } from './ready-plan.test-helper';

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
  for (const game of ['dragon-star-dash', 'blank']) {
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

let n = 0;
/** A launched game (flying dragon) with `edits` edits on top. */
async function launched(edits: string[] = []): Promise<{ game: Game; r: BuildRunner }> {
  const parent = await findOrCreateParent(db, { email: `v${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  const kid = (await addKid(db, parent.id, { name: 'Ari', age: 9 })).kid!;
  const r = runner();
  let game = await createGame(db, kid);
  await readyByChat(db, kid, game, ['a dragon that flies', 'collect stars']);
  await startSneakPeek(db, r, game);
  await r.idle();
  [game] = (await db.select().from(games).where(eq(games.id, game.id))) as [Game];
  await launchGame(db, r, game);
  await r.idle();
  [game] = (await db.select().from(games).where(eq(games.id, game.id))) as [Game];
  const spec = (await getDesign(db, game))!.spec!;
  for (const request of edits) {
    await requestBuild(db, r, { gameId: game.id, kind: 'edit', spec, request });
    await r.idle();
  }
  return { game, r };
}

describe('versions and undo', () => {
  it('lists versions since launch, newest first, with words for each', async () => {
    const { game } = await launched(['make it spooky', 'more stars']);
    const history = await playableVersions(db, game);
    expect(history.map((e) => [e.version.number, versionLabel(e)])).toEqual([
      [4, 'Changed: more stars'],
      [3, 'Changed: make it spooky'],
      [2, 'Launched'],
    ]);
  });

  it('going back adds a version with the earlier bundle; history only grows', async () => {
    const { game } = await launched(['make it spooky']);
    const [edit, launch] = await playableVersions(db, game);
    const result = await restoreVersion(db, game, launch!.version.id);
    expect(result.version).toMatchObject({ number: 4, kind: 'restore', restoredFrom: 2 });
    expect(result.version!.bundleKey).toBe(launch!.version.bundleKey);
    const history = await playableVersions(db, game);
    expect(history.map((e) => versionLabel(e))).toEqual([
      'Went back to version 2',
      'Changed: make it spooky',
      'Launched',
    ]);
    // And forward again to the edit.
    const again = await restoreVersion(db, game, edit!.version.id);
    expect(again.version).toMatchObject({ number: 5, restoredFrom: 3 });
  });

  it("refuses going back to the current version, other games' versions, and drafts", async () => {
    const { game } = await launched(['make it spooky']);
    const other = await launched();
    const [current] = await playableVersions(db, game);
    expect((await restoreVersion(db, game, current!.version.id)).error).toMatch(/already/);
    const [theirs] = await playableVersions(db, other.game);
    expect((await restoreVersion(db, game, theirs!.version.id)).error).toMatch(/not found/);
    expect(
      (await restoreVersion(db, { ...game, status: 'draft' }, current!.version.id)).error,
    ).toMatch(/launched/);
  });

  it('waits for a change being built', async () => {
    const { game } = await launched(['make it spooky']);
    const [, launch] = await playableVersions(db, game);
    await db
      .insert(builds)
      .values({ gameId: game.id, kind: 'edit', spec: launch!.version.spec, request: 'x' });
    expect((await restoreVersion(db, game, launch!.version.id)).error).toMatch(/Wait/);
  });
});

describe('LaunchedView (screen 6)', () => {
  it('play, tweak with suggestions and what is locked, undo to the version before', () => {
    const html = renderToStaticMarkup(
      <LaunchedView
        game={{ id: 'g1', title: 'Star Quest' }}
        thumb={{ seed: 'g1', movement: 'flying' }}
        launchedOn="Nov 2"
        versions={[
          { id: 'v3', number: 3, label: 'Changed: more stars' },
          { id: 'v2', number: 2, label: 'Launched' },
        ]}
        editsLeft={4}
        editsLimit={5}
        locked="the dragon, tap to fly"
        suggestions={['Spooky music', 'Add an owl']}
      />,
    );
    expect(html).toContain('href="/play/g1/game"');
    expect(html).toContain('4 of 5 edits left');
    expect(html).toContain('value="Spooky music"');
    expect(html).toContain('Locked at launch: the dragon, tap to fly.');
    expect(html).toContain('Version 3 · Changed: more stars');
    expect(html).toContain('Undo');
    expect(html).toContain('value="v2"');
  });

  it('suggests small changes that fit the game', () => {
    const suggestions = tweakSuggestions(
      JSON.parse(
        readFileSync(
          join(import.meta.dirname, '../../../../packages/spec/examples/dragon-star-dash.json'),
          'utf8',
        ),
      ) as GameSpec,
    );
    expect(suggestions).toEqual([
      'Make the little dragon pink',
      'Spooky music',
      'Add an owl',
      'Give me 5 lives',
    ]);
  });

  it('can load games from a separate origin', () => {
    expect(bundleUrl('g/b', 'index.html', 'http://127.0.0.1:3000/')).toBe(
      'http://127.0.0.1:3000/bundles/g/b/index.html',
    );
    expect(bundleUrl('g/b', 'index.html', '')).toBe('/bundles/g/b/index.html');
  });
});

describe('rescued games in the history', () => {
  it('say when a launch was made simpler and when Pixel finished the full game', () => {
    const version = (kind: 'launch' | 'edit') => ({ kind, restoredFrom: null }) as never;
    const rescue = { how: 'simpler' as const, note: 'collect them.', failedWith: [] };
    expect(versionLabel({ version: version('launch'), rescue })).toBe(
      'Launched (a simpler version)',
    );
    expect(
      versionLabel({ version: version('edit'), request: 'the full idea', background: true }),
    ).toBe('Pixel finished your full game');
  });
});
