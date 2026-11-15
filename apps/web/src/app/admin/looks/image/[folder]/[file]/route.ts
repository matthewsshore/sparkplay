/** A looks-benchmark picture (admins only). */
import { readFileSync } from 'node:fs';
import { notFound } from 'next/navigation';
import { isAdmin } from '@/admin/admin';
import { looksImage } from '@/admin/looks';
import { getAuth } from '@/auth/server';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ folder: string; file: string }> },
) {
  const parent = await (await getAuth()).parent();
  if (!parent || !isAdmin(parent.email)) notFound();
  const { folder, file } = await context.params;
  const path = looksImage(folder, file);
  if (!path) notFound();
  return new Response(readFileSync(path), {
    headers: {
      'Content-Type': file.endsWith('.png') ? 'image/png' : 'image/jpeg',
      'Cache-Control': 'private, max-age=3600',
    },
  });
}
