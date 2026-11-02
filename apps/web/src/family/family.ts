/**
 * Parents and kid profiles. Kids are only ever reached through their parent, so one family
 * can't see another's kids.
 */
import { and, asc, eq } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { kids, parents } from '@/db/schema';

export type Parent = typeof parents.$inferSelect;
export type Kid = typeof kids.$inferSelect;

export const MIN_AGE = 5;
export const MAX_AGE = 12;
export const MAX_KIDS = 8;
export const MAX_NAME_LENGTH = 20;

/** A kid's first name or nickname: letters, spaces, hyphens and apostrophes. */
export function checkKidName(raw: string): { name?: string; error?: string } {
  const name = raw.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (name === '') return { error: 'Please enter a first name or nickname.' };
  if (name.length > MAX_NAME_LENGTH)
    return { error: `Please keep it to ${MAX_NAME_LENGTH} letters or fewer.` };
  if (!/^[\p{L}][\p{L}\p{M}' -]*$/u.test(name))
    return { error: 'Please use letters only (a first name or nickname, no numbers).' };
  return { name };
}

export function checkAge(raw: unknown): { age?: number; error?: string } {
  const age = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE)
    return { error: `Sparkplay is for kids aged ${MIN_AGE} to ${MAX_AGE}.` };
  return { age };
}

export function checkEmail(raw: string): { email?: string; error?: string } {
  const email = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    return { error: 'Please enter a valid email address.' };
  return { email };
}

/** Finds the parent with this email, or creates them. */
export async function findOrCreateParent(
  db: Db,
  input: { email: string; displayName: string },
): Promise<Parent> {
  const { email, error } = checkEmail(input.email);
  if (!email) throw new Error(error);
  const displayName = input.displayName.trim().slice(0, 60) || email.split('@')[0]!;
  const [created] = await db
    .insert(parents)
    .values({ email, displayName })
    .onConflictDoNothing({ target: parents.email })
    .returning();
  if (created) return created;
  const [existing] = await db.select().from(parents).where(eq(parents.email, email));
  return existing!;
}

export async function getParent(db: Db, parentId: string): Promise<Parent | undefined> {
  const [parent] = await db.select().from(parents).where(eq(parents.id, parentId));
  return parent;
}

/** Records the parent's consent (a stub until verifiable parental consent is in place). */
export async function recordConsent(db: Db, parentId: string, at = new Date()): Promise<void> {
  await db.update(parents).set({ consentAt: at }).where(eq(parents.id, parentId));
}

export async function listKids(db: Db, parentId: string): Promise<Kid[]> {
  return db
    .select()
    .from(kids)
    .where(eq(kids.parentId, parentId))
    .orderBy(asc(kids.createdAt), asc(kids.name));
}

export async function getKid(db: Db, parentId: string, kidId: string): Promise<Kid | undefined> {
  const [kid] = await db
    .select()
    .from(kids)
    .where(and(eq(kids.id, kidId), eq(kids.parentId, parentId)));
  return kid;
}

export type AddKidResult = { kid: Kid; error?: undefined } | { kid?: undefined; error: string };

export async function addKid(
  db: Db,
  parentId: string,
  input: { name: string; age: unknown },
): Promise<AddKidResult> {
  const parent = await getParent(db, parentId);
  if (!parent) return { error: 'Please sign in again.' };
  if (!parent.consentAt) return { error: 'Please give consent before adding a kid.' };
  const name = checkKidName(input.name);
  if (!name.name) return { error: name.error! };
  const age = checkAge(input.age);
  if (age.age === undefined) return { error: age.error! };
  if ((await listKids(db, parentId)).length >= MAX_KIDS)
    return { error: `A family can have up to ${MAX_KIDS} kid profiles.` };
  const [kid] = await db
    .insert(kids)
    .values({ parentId, name: name.name, age: age.age })
    .returning();
  return { kid: kid! };
}

export async function removeKid(db: Db, parentId: string, kidId: string): Promise<boolean> {
  const removed = await db
    .delete(kids)
    .where(and(eq(kids.id, kidId), eq(kids.parentId, parentId)))
    .returning({ id: kids.id });
  return removed.length > 0;
}
