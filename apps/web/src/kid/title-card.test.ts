import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { openDb, type Db } from '@/db/client';
import { games } from '@/db/schema';
import { addKid, findOrCreateParent, recordConsent } from '@/family/family';
import { createGame, NEW_GAME_TITLE, type Game } from './games';
import { readyByChat } from './ready-plan.test-helper';
import { nameChecker, nameGame, titleCardFor } from './title-card';
import { GET } from '@/app/made/[id]/[file]/route';

// Set before anything imports the made things' folder.
await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  process.env.SPARKPLAY_MADE_DIR = mkdtempSync(`${tmpdir()}/title-made-`);
});

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

let n = 0;
async function plannedGame(): Promise<Game> {
  const parent = await findOrCreateParent(db, { email: `tc${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  const kid = (await addKid(db, parent.id, { name: 'Ari', age: 8 })).kid!;
  const game = await createGame(db, kid);
  await readyByChat(db, kid, game, ['a dragon that flies', 'collect stars']);
  return reload(game.id);
}

const reload = async (id: string) =>
  ((await db.select().from(games).where(eq(games.id, id))) as [Game])[0];

/** A name check that records what it was asked and answers as told. */
function checker(ok: boolean) {
  const asked: string[] = [];
  const check = (name: string) => {
    asked.push(name);
    return Promise.resolve({ ok, name: ok ? name : '' });
  };
  return { asked, check };
}

describe('the title card', () => {
  it("starts unnamed, with Pixel's ideas from the plan", async () => {
    const game = await plannedGame();
    const card = await titleCardFor(db, game);
    expect(card.style).toBeNull();
    expect(card.ideas.length).toBeGreaterThan(0);
    expect(card.ideas.every((idea) => idea.length <= 40)).toBe(true);
    if (game.title === NEW_GAME_TITLE) expect(card.name).toBe('');
  });

  it("uses one of Pixel's ideas as it is, with no check", async () => {
    const game = await plannedGame();
    const [idea] = (await titleCardFor(db, game)).ideas;
    const { asked, check } = checker(false);
    expect(
      await nameGame(db, game, { name: ` ${idea!.toUpperCase()} `, style: 'wobbly' }, check),
    ).toBe(undefined);
    expect(asked).toEqual([]);
    const named = await reload(game.id);
    expect(named.title).toBe(idea);
    expect(named.titleStyle).toBe('wobbly');
    expect((await titleCardFor(db, named)).style).toBe('wobbly');
  });

  it("checks the kid's own name, and keeps the old one when the check says no", async () => {
    const game = await plannedGame();
    const ok = checker(true);
    expect(await nameGame(db, game, { name: 'Bubble   Dash', style: 'bubbly' }, ok.check)).toBe(
      undefined,
    );
    expect(ok.asked).toEqual(['Bubble Dash']);
    expect((await reload(game.id)).title).toBe('Bubble Dash');

    const no = checker(false);
    expect(await nameGame(db, game, { name: 'Not nice', style: 'blocky' }, no.check)).toMatch(
      /different name/,
    );
    const after = await reload(game.id);
    expect(after.title).toBe('Bubble Dash');
    expect(after.titleStyle).toBe('bubbly');
  });

  it('cuts a made hero out of its grey background, while its character is still being made', async () => {
    const game = await plannedGame();
    const dir = join(process.env.SPARKPLAY_MADE_DIR!, game.id);
    const pickHero = async (svg: string, id: string) => {
      mkdirSync(dir, { recursive: true });
      await sharp(Buffer.from(svg))
        .png()
        .toFile(join(dir, `${id}.png`));
      const pictures = [{ id, url: `/made/${game.id}/${id}.png` }];
      const hero = { status: 'making', chosen: id, rounds: [{ pictures }] };
      writeFileSync(join(dir, 'hero.json'), JSON.stringify(hero));
    };
    const grey = '<rect width="300" height="300" fill="#dcdcdc"/>';
    const svg = (inside: string) =>
      `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300">${inside}</svg>`;
    await pickHero(svg(`${grey}<circle cx="150" cy="150" r="80" fill="#e33"/>`), 'hero-1-2');
    const { art } = await titleCardFor(db, game);
    expect(art.hero).toBe(`/made/${game.id}/hero-cutout-hero-1-2.png`);
    // The address is served, with see-through corners.
    const params = Promise.resolve({ id: game.id, file: 'hero-cutout-hero-1-2.png' });
    const response = await GET(new Request('http://test.local'), { params });
    expect(response.status).toBe(200);
    const { data } = await sharp(Buffer.from(await response.arrayBuffer()))
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(data[3]).toBe(0);
    // Nothing to cut out: the picture as it is.
    await pickHero(svg(grey), 'hero-1-3');
    expect((await titleCardFor(db, game)).art.hero).toBe(`/made/${game.id}/hero-1-3.png`);
  });

  it('asks for a name and a lettering it knows', async () => {
    const game = await plannedGame();
    const { check } = checker(true);
    expect(await nameGame(db, game, { name: '  ', style: 'bubbly' }, check)).toMatch(/name/);
    expect(await nameGame(db, game, { name: 'Fine', style: 'comic-sans' }, check)).toMatch(
      /letters/,
    );
    expect((await reload(game.id)).titleStyle).toBeNull();
  });

  it('in dev, turns down names with personal details without a model', async () => {
    const check = nameChecker('dev');
    expect(await check('Sky Dash')).toEqual({ ok: true, name: 'Sky Dash' });
    expect((await check('call 555-123-4567')).ok).toBe(false);
  });
});
