import { redirect } from 'next/navigation';
import { PlayView } from '@/components/play-view';
import { getDb } from '@/db/client';
import { requireGame } from '@/kid/server';
import { playableVersions, versionLabel } from '@/kid/versions';

export const dynamic = 'force-dynamic';

export default async function PlayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const { game } = await requireGame(id);
  if (game.status !== 'launched') redirect(`/games/${game.id}`);
  const history = await playableVersions(await getDb(), game);
  const current = history[0];
  if (!current) redirect(`/games/${game.id}`);
  return (
    <PlayView
      game={game}
      bundleKey={current.version.bundleKey}
      versions={history.map((e) => ({
        id: e.version.id,
        number: e.version.number,
        label: versionLabel(e),
        createdAt: e.version.createdAt,
      }))}
      {...(error && { error })}
    />
  );
}
