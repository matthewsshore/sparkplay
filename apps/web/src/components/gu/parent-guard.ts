/** Server-only: the signed-in, consented parent, or back to the parent start page. */
import { redirect } from 'next/navigation';
import { getAuth } from '@/auth/server';
import type { Parent } from '@/family/family';

export async function requireParent(): Promise<Parent> {
  const parent = await (await getAuth()).parent();
  if (!parent || !parent.consentAt) redirect('/parent');
  return parent;
}
