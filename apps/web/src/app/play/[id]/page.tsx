import { redirect } from 'next/navigation';
import { EditPanel } from '@/components/edit-panel';
import { PlayView } from '@/components/play-view';
import { getDb } from '@/db/client';
import { getEditState } from '@/kid/edits';
import { latestBuild } from '@/kid/games';
import { requireGame } from '@/kid/server';
import { playableVersions, versionLabel } from '@/kid/versions';

export const dynamic = 'force-dynamic';

export default async function PlayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; newGame?: string }>;
}) {
  const [{ id }, { error, newGame }] = await Promise.all([params, searchParams]);
  const { kid, game } = await requireGame(id);
  if (game.status !== 'launched') redirect(`/games/${game.id}`);
  const db = await getDb();
  const [history, edit, build] = await Promise.all([
    playableVersions(db, game),
    getEditState(db, kid, game),
    latestBuild(db, game),
  ]);
  const active = build && (build.status === 'queued' || build.status === 'running');
  // The last kid message is the idea to carry over when Pixel steered it to a new game.
  const lastKid = edit?.messages.filter((m) => m.from === 'kid').at(-1)?.text;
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
    >
      <EditPanel
        gameId={game.id}
        messages={edit?.messages ?? []}
        {...(edit?.pending && {
          pending: { category: edit.pending.category, summary: edit.pending.summary },
        })}
        {...(newGame && lastKid && { newGameIdea: lastKid })}
        {...(active && { activeBuild: { id: build.id, kind: build.kind } })}
        failedEdit={build?.kind === 'edit' && build.status === 'failed'}
      />
    </PlayView>
  );
}
