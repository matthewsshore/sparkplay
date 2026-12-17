/**
 * Sign-in behind an interface. Today: a dev stub (sign in with an email, no password, no real
 * consent). Later: a real provider and verifiable parental consent, after the children's privacy
 * review. Pages only use `Auth`, so the swap touches this folder alone.
 *
 * A session is a signed-in parent; the kid who is playing is picked on the device and is only
 * accepted if they belong to that parent.
 */
import type { Db } from '@/db/client';
import { findOrCreateParent, getKid, getParent, type Kid, type Parent } from '@/family/family';

/** The cookie operations auth needs (Next's `cookies()` fits). */
export interface CookieJar {
  get(name: string): { value: string } | undefined;
  set(
    name: string,
    value: string,
    options: { httpOnly: boolean; sameSite: 'lax'; secure: boolean; path: string; maxAge: number },
  ): void;
  delete(name: string): void;
}

export interface Auth {
  /** The signed-in parent, if any. */
  parent(): Promise<Parent | undefined>;
  /** The kid playing on this device (must belong to the signed-in parent). */
  kid(): Promise<Kid | undefined>;
  signIn(input: { email: string; displayName: string }): Promise<Parent>;
  signOut(): void;
  pickKid(kidId: string): Promise<Kid | undefined>;
  clearKid(): void;
}

export const PARENT_COOKIE = 'sp_parent';
export const KID_COOKIE = 'sp_kid';
const MONTH = 60 * 60 * 24 * 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A private kid test on one laptop (`pnpm kid-test`): the production build served over plain http,
 * to this machine and tablets on the same network.
 */
export function isKidTest(env: Record<string, string | undefined> = process.env): boolean {
  return env.SPARKPLAY_KID_TEST === '1';
}

/** Whether the dev stub may run: never in production unless explicitly allowed. */
export function devAuthAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV !== 'production' || env.SPARKPLAY_DEV_AUTH === '1' || isKidTest(env);
}

/**
 * Dev stub: the cookie holds the parent's id with no signature, so anyone can sign in as
 * anyone. Fine for local dev and tests; refused in production builds unless
 * `SPARKPLAY_DEV_AUTH=1`.
 */
export function devAuth(
  db: Db,
  cookies: CookieJar,
  env: Record<string, string | undefined> = process.env,
): Auth {
  if (!devAuthAllowed(env))
    throw new Error(
      'The dev sign-in stub is disabled in production. Set up a real auth provider (or SPARKPLAY_DEV_AUTH=1 for a private demo).',
    );
  const options = {
    httpOnly: true,
    sameSite: 'lax' as const,
    // A tablet opens a kid test at the laptop's http address, where a browser drops secure cookies.
    secure: env.NODE_ENV === 'production' && !isKidTest(env),
    path: '/',
    maxAge: MONTH,
  };
  const id = (name: string) => {
    const value = cookies.get(name)?.value;
    return value && UUID.test(value) ? value : undefined;
  };
  const auth: Auth = {
    async parent() {
      const parentId = id(PARENT_COOKIE);
      return parentId ? getParent(db, parentId) : undefined;
    },
    async kid() {
      const parentId = id(PARENT_COOKIE);
      const kidId = id(KID_COOKIE);
      return parentId && kidId ? getKid(db, parentId, kidId) : undefined;
    },
    async signIn(input) {
      const parent = await findOrCreateParent(db, input);
      cookies.set(PARENT_COOKIE, parent.id, options);
      cookies.delete(KID_COOKIE);
      return parent;
    },
    signOut() {
      cookies.delete(PARENT_COOKIE);
      cookies.delete(KID_COOKIE);
    },
    async pickKid(kidId) {
      const parentId = id(PARENT_COOKIE);
      if (!parentId || !UUID.test(kidId)) return undefined;
      const kid = await getKid(db, parentId, kidId);
      if (kid) cookies.set(KID_COOKIE, kid.id, options);
      return kid;
    },
    clearKid() {
      cookies.delete(KID_COOKIE);
    },
  };
  return auth;
}
