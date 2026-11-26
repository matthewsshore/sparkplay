import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TextModel } from '@sparkplay/pixel';
import type { Db } from '@/db/client';
import type { Kid } from '@/family/family';

process.env.SPARKPLAY_MADE_DIR = mkdtempSync(join(tmpdir(), 'named-'));
let db: Db;
let app: {
  games: typeof import('./games');
  guided: typeof import('./guided');
  made: typeof import('./made');
  family: typeof import('@/family/family');
};
beforeAll(async () => {
  const { openDb } = await import('@/db/client');
  db = await openDb();
  app = {
    games: await import('./games'),
    guided: await import('./guided'),
    made: await import('./made'),
    family: await import('@/family/family'),
  };
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

const kid = <T>(value: T) => ({ value, source: 'kid', locked: false });
/** Pixel filling the plan from the kid's first message (like the real model would). */
function pixelFills(patch: unknown[]): TextModel {
  return {
    generate: () =>
      Promise.resolve({
        text: `\`\`\`json\n${JSON.stringify({ reply: 'Ooh!', patch, safety: 'ok' })}\n\`\`\``,
      }),
  };
}
const idea = (hero: string, world: string) =>
  pixelFills([
    { op: 'add', path: '/core/hero', value: { role: kid(hero) } },
    { op: 'add', path: '/core/movement', value: kid('top-down') },
    { op: 'add', path: '/core/win', value: kid({ type: 'collect', target: 'gem', count: 10 }) },
    { op: 'add', path: '/flavor/collectibles', value: kid([{ name: 'gem', points: 1 }]) },
    { op: 'add', path: '/flavor/setting', value: kid(world) },
    { op: 'add', path: '/flavor/artStyle', value: kid('cartoon') },
    { op: 'add', path: '/flavor/hazards', value: kid([{ name: 'grumpy cloud' }]) },
  ]);

let n = 0;
async function newKid(): Promise<Kid> {
  const { findOrCreateParent, recordConsent, addKid } = app.family;
  const parent = await findOrCreateParent(db, { email: `n${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  return (await addKid(db, parent.id, { name: 'Ari', age: 8 })).kid!;
}

describe('a hero or world the kid named', () => {
  it('is drawn for them to pick, without asking again: the hero first, then the world', async () => {
    const me = await newKid();
    const game = await app.games.createGame(db, me);
    await app.games.chat(db, me, game, 'a robot in a candy land', idea('a robot', 'a candy land'));
    await app.guided.drawWhatTheyNamed(db, me, game);
    expect(app.made.readMade(game.id, 'hero')).toMatchObject({
      status: 'drawing',
      description: 'a robot',
    });
    // The world waits for the hero, who is drawn in it.
    expect(app.made.readMade(game.id, 'world')).toBeUndefined();
    const design = await app.games.getDesign(db, game);
    expect(design?.state.guided?.hero).toEqual({ text: 'a robot' });
    // Drawing already: nothing starts twice.
    await app.guided.drawWhatTheyNamed(db, me, game);
    await app.made.madeJob(game.id, 'hero');
    expect(app.made.readMade(game.id, 'hero')?.status).toBe('pictures');

    // The kid picks a picture of their robot: the candy land is drawn next.
    const picture = app.made.readMade(game.id, 'hero')!.rounds[0]!.pictures[0]!.id;
    await app.guided.setPicture(db, me, game, 'hero', picture);
    await app.guided.drawWhatTheyNamed(db, me, game);
    expect(app.made.readMade(game.id, 'world')).toMatchObject({ description: 'a candy land' });
  });

  it('a hero we have ready opens its card instead (nothing is drawn)', async () => {
    const me = await newKid();
    const game = await app.games.createGame(db, me);
    await app.games.chat(db, me, game, "I'm a cat", idea('a cat', 'a candy land'));
    await app.guided.drawWhatTheyNamed(db, me, game);
    expect(app.made.readMade(game.id, 'hero')).toBeUndefined();
  });
});
