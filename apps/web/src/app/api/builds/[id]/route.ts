/** A build's status for the kid's progress screen (only the kid's own builds). */
import { getAuth } from '@/auth/server';
import { getBuildRunner } from '@/builds';
import { getDb } from '@/db/client';
import { buildForKid } from '@/kid/games';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const kid = await (await getAuth()).kid();
  if (!kid) return Response.json({ error: 'Not signed in' }, { status: 401 });
  const build = await buildForKid(await getDb(), kid, id);
  if (!build) return Response.json({ error: 'Not found' }, { status: 404 });
  const progress = (await getBuildRunner()).progress(build.id);
  return Response.json(
    { status: build.status, kind: build.kind, progress: progress ?? null },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
