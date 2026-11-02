/** Server-only admin guard. */
import { notFound } from 'next/navigation';
import { getAuth } from '@/auth/server';
import type { Parent } from '@/family/family';
import { isAdmin } from './admin';

/** The signed-in admin, or a 404 (the admin area doesn't reveal that it exists). */
export async function requireAdmin(): Promise<Parent> {
  const parent = await (await getAuth()).parent();
  if (!parent || !isAdmin(parent.email)) notFound();
  return parent;
}
