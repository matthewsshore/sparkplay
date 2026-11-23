import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDb, type Db } from '@/db/client';
import { addKid, findOrCreateParent, recordConsent, type Kid } from '@/family/family';
import { answersOf, createWorld, getWorld, listWorlds, moveAnswers, saveCardMove } from './worlds';

let db: Db;
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

let n = 0;
async function newKid(age = 8): Promise<Kid> {
  const parent = await findOrCreateParent(db, { email: `w${n++}@example.test`, displayName: 'P' });
  await recordConsent(db, parent.id);
  return (await addKid(db, parent.id, { name: 'Mia', age })).kid!;
}

describe('worlds in the web app', () => {
  it('starts a world at the cards, and only its kid can open it', async () => {
    const kid = await newKid();
    const other = await newKid();
    const world = await createWorld(db, kid);
    expect(world.status).toBe('cards');
    expect((await getWorld(db, kid, world.id))?.id).toBe(world.id);
    expect(await getWorld(db, other, world.id)).toBeUndefined();
    expect(await getWorld(db, kid, 'not-an-id')).toBeUndefined();
    expect((await listWorlds(db, kid)).map((w) => w.id)).toEqual([world.id]);
  });

  it('records taps, surprises, words and "That\'s it"', () => {
    let a = moveAnswers({}, { kind: 'tap', step: 'world', card: 'reef' });
    expect(a.world).toEqual({ pick: ['reef'] });
    a = moveAnswers(a, { kind: 'surprise', step: 'pet' }, () => 0);
    expect(a.pet).toMatchObject({ pick: ['cat'], surprise: true });
    a = moveAnswers(a, { kind: 'text', step: 'home', text: 'a shell house'.repeat(20) });
    expect(a.home && 'text' in a.home && a.home.text.length).toBe(120);
    a = moveAnswers(a, { kind: 'tap', step: 'fun', card: 'catch' });
    expect(a.fun).toEqual({ pick: ['catch'], open: true });
    expect(moveAnswers(a, { kind: 'done' }).fun).toEqual({ pick: ['catch'] });
  });

  it('saves answers and names the world after its place, never the kid', async () => {
    const kid = await newKid(9);
    const world = await createWorld(db, kid);
    await saveCardMove(db, kid, world, { kind: 'tap', step: 'world', card: 'reef' });
    const saved = (await getWorld(db, kid, world.id))!;
    expect(answersOf(saved).world).toEqual({ pick: ['reef'] });
    expect(saved.status).toBe('cards');
    expect(saved.title).toBe('Under The Sea');
    expect(saved.title).not.toContain('Mia');
  });
});

describe('pictures', () => {
  it('come from Gemini only when asked, else the dev pictures', async () => {
    const { pictureChoice } = await import('./worlds');
    expect(pictureChoice({})).toBe('dev');
    expect(pictureChoice({ SPARKPLAY_PICTURES: 'gemini' })).toBe('gemini');
    expect(pictureChoice({ SPARKPLAY_PICTURES: 'something' })).toBe('dev');
  });
});
