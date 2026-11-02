import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDb, type Db } from '@/db/client';
import {
  addKid,
  checkAge,
  checkEmail,
  checkKidName,
  findOrCreateParent,
  getKid,
  listKids,
  MAX_KIDS,
  recordConsent,
  removeKid,
} from './family';

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

let n = 0;
async function consentedParent() {
  const parent = await findOrCreateParent(db, {
    email: `parent${n++}@example.test`,
    displayName: 'Sam',
  });
  await recordConsent(db, parent.id);
  return parent;
}

describe('kid names, ages and emails', () => {
  it.each([
    ['Ari', 'Ari'],
    ['  Mary   Jo ', 'Mary Jo'],
    ["Zoë-O'Neil", "Zoë-O'Neil"],
    ['李明', '李明'],
  ])('accepts %j', (raw, name) => {
    expect(checkKidName(raw)).toEqual({ name });
  });

  it.each(['', '   ', 'kid123', 'ari@example.com', '-Ari', 'A'.repeat(21), 'Ari <3'])(
    'rejects %j',
    (raw) => {
      expect(checkKidName(raw).error).toBeDefined();
    },
  );

  it('ages are whole numbers from 5 to 12', () => {
    expect(checkAge('8')).toEqual({ age: 8 });
    expect(checkAge(5).age).toBe(5);
    for (const bad of ['4', '13', '7.5', '', 'eight', undefined])
      expect(checkAge(bad).error).toBeDefined();
  });

  it('emails are trimmed and lower-cased', () => {
    expect(checkEmail(' Sam@Example.TEST ')).toEqual({ email: 'sam@example.test' });
    expect(checkEmail('not-an-email').error).toBeDefined();
  });
});

describe('family', () => {
  it('signing in twice with the same email finds the same parent', async () => {
    const a = await findOrCreateParent(db, { email: 'Twice@Example.test', displayName: 'Sam' });
    const b = await findOrCreateParent(db, { email: 'twice@example.test', displayName: 'Other' });
    expect(b.id).toBe(a.id);
    expect(b.displayName).toBe('Sam');
  });

  it('a parent must consent before adding kids', async () => {
    const parent = await findOrCreateParent(db, {
      email: 'noconsent@example.test',
      displayName: '',
    });
    expect(parent.displayName).toBe('noconsent');
    expect((await addKid(db, parent.id, { name: 'Ari', age: 8 })).error).toMatch(/consent/);
    await recordConsent(db, parent.id);
    expect((await addKid(db, parent.id, { name: 'Ari', age: 8 })).kid?.name).toBe('Ari');
  });

  it('adds, lists and removes kids', async () => {
    const parent = await consentedParent();
    const ari = await addKid(db, parent.id, { name: 'Ari', age: '6' });
    await addKid(db, parent.id, { name: 'Bo', age: 11 });
    expect(ari.kid).toMatchObject({ name: 'Ari', age: 6 });
    expect((await listKids(db, parent.id)).map((k) => k.name)).toEqual(['Ari', 'Bo']);
    expect(await removeKid(db, parent.id, ari.kid!.id)).toBe(true);
    expect((await listKids(db, parent.id)).map((k) => k.name)).toEqual(['Bo']);
  });

  it('rejects bad names and ages with a message for the parent', async () => {
    const parent = await consentedParent();
    expect((await addKid(db, parent.id, { name: 'kid99', age: 8 })).error).toMatch(/letters/);
    expect((await addKid(db, parent.id, { name: 'Ari', age: 14 })).error).toMatch(/5 to 12/);
  });

  it(`limits a family to ${MAX_KIDS} kids`, async () => {
    const parent = await consentedParent();
    for (let i = 0; i < MAX_KIDS; i++)
      await addKid(db, parent.id, { name: `Kid ${'abcdefgh'[i]}`, age: 7 });
    expect((await addKid(db, parent.id, { name: 'One More', age: 7 })).error).toMatch(/up to/);
  });

  it("one family can't see or remove another family's kids", async () => {
    const mine = await consentedParent();
    const theirs = await consentedParent();
    const { kid } = await addKid(db, theirs.id, { name: 'Cy', age: 9 });
    expect(await getKid(db, mine.id, kid!.id)).toBeUndefined();
    expect(await removeKid(db, mine.id, kid!.id)).toBe(false);
    expect(await getKid(db, theirs.id, kid!.id)).toBeDefined();
  });
});
