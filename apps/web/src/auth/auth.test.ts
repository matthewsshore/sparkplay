import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDb, type Db } from '@/db/client';
import { addKid, recordConsent } from '@/family/family';
import { devAuth, devAuthAllowed, KID_COOKIE, PARENT_COOKIE, type CookieJar } from './auth';

let db: Db;
// PGlite starts a WebAssembly Postgres: slow when several test files start at once.
beforeAll(async () => {
  db = await openDb();
}, 60_000);
afterAll(async () => {
  await db.$client.close();
});

/** An in-memory cookie jar, like one browser. */
function jar(): CookieJar & { values: Map<string, string>; lastOptions?: unknown } {
  const values = new Map<string, string>();
  const j: CookieJar & { values: Map<string, string>; lastOptions?: unknown } = {
    values,
    get: (name) => (values.has(name) ? { value: values.get(name)! } : undefined),
    set: (name, value, options) => {
      values.set(name, value);
      j.lastOptions = options;
    },
    delete: (name) => void values.delete(name),
  };
  return j;
}
const dev = { NODE_ENV: 'development' };

describe('dev auth', () => {
  it('signs in, remembers the parent in an http-only cookie, and signs out', async () => {
    const cookies = jar();
    const auth = devAuth(db, cookies, dev);
    expect(await auth.parent()).toBeUndefined();
    const parent = await auth.signIn({ email: 'sam@example.test', displayName: 'Sam' });
    expect(cookies.values.get(PARENT_COOKIE)).toBe(parent.id);
    expect(cookies.lastOptions).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/' });
    expect((await devAuth(db, cookies, dev).parent())?.id).toBe(parent.id);
    auth.signOut();
    expect(await auth.parent()).toBeUndefined();
  });

  it("only picks the signed-in parent's own kids", async () => {
    const mine = jar();
    const theirs = jar();
    const me = await devAuth(db, mine, dev).signIn({ email: 'me@example.test', displayName: 'Me' });
    const them = await devAuth(db, theirs, dev).signIn({
      email: 'them@example.test',
      displayName: 'Them',
    });
    await recordConsent(db, me.id);
    await recordConsent(db, them.id);
    const { kid: myKid } = await addKid(db, me.id, { name: 'Ari', age: 6 });
    const { kid: theirKid } = await addKid(db, them.id, { name: 'Bo', age: 10 });

    const auth = devAuth(db, mine, dev);
    expect(await auth.pickKid(theirKid!.id)).toBeUndefined();
    expect(mine.values.has(KID_COOKIE)).toBe(false);
    expect((await auth.pickKid(myKid!.id))?.name).toBe('Ari');
    expect((await auth.kid())?.id).toBe(myKid!.id);

    // A forged kid cookie for another family's kid is ignored.
    mine.values.set(KID_COOKIE, theirKid!.id);
    expect(await auth.kid()).toBeUndefined();
    auth.clearKid();
    expect(mine.values.has(KID_COOKIE)).toBe(false);
  });

  it('signing in as someone else forgets the picked kid', async () => {
    const cookies = jar();
    const auth = devAuth(db, cookies, dev);
    const parent = await auth.signIn({ email: 'switch@example.test', displayName: 'A' });
    await recordConsent(db, parent.id);
    const { kid } = await addKid(db, parent.id, { name: 'Cy', age: 8 });
    await auth.pickKid(kid!.id);
    await auth.signIn({ email: 'other@example.test', displayName: 'B' });
    expect(cookies.values.has(KID_COOKIE)).toBe(false);
  });

  it('ignores cookies that are not ids', async () => {
    const cookies = jar();
    cookies.values.set(PARENT_COOKIE, "1' or '1'='1");
    expect(await devAuth(db, cookies, dev).parent()).toBeUndefined();
  });

  it('is refused in production unless explicitly allowed', () => {
    expect(devAuthAllowed({ NODE_ENV: 'development' })).toBe(true);
    expect(devAuthAllowed({ NODE_ENV: 'test' })).toBe(true);
    expect(devAuthAllowed({ NODE_ENV: 'production' })).toBe(false);
    expect(devAuthAllowed({ NODE_ENV: 'production', SPARKPLAY_DEV_AUTH: '1' })).toBe(true);
    expect(() => devAuth(db, jar(), { NODE_ENV: 'production' })).toThrow(/disabled in production/);
  });

  it('uses secure cookies in production', async () => {
    const cookies = jar();
    await devAuth(db, cookies, { NODE_ENV: 'production', SPARKPLAY_DEV_AUTH: '1' }).signIn({
      email: 'demo@example.test',
      displayName: 'Demo',
    });
    expect(cookies.lastOptions).toMatchObject({ secure: true });
  });

  it('works over plain http in a kid test on a laptop', async () => {
    const env = { NODE_ENV: 'production', SPARKPLAY_KID_TEST: '1' };
    expect(devAuthAllowed(env)).toBe(true);
    const cookies = jar();
    await devAuth(db, cookies, env).signIn({ email: 'demo@example.test', displayName: 'Demo' });
    expect(cookies.lastOptions).toMatchObject({ secure: false });
  });
});
