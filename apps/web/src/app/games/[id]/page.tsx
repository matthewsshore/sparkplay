import { GameView } from '@/components/game-view';
import { getDb } from '@/db/client';
import { getDesign, latestBuild, latestVersion } from '@/kid/games';
import { requireGame } from '@/kid/server';

export const dynamic = 'force-dynamic';

export default async function GamePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const { game } = await requireGame(id);
  const db = await getDb();
  const [design, build, peek] = await Promise.all([
    getDesign(db, game),
    latestBuild(db, game),
    latestVersion(db, game, 'sneak-peek'),
  ]);
  const active = build && (build.status === 'queued' || build.status === 'running');
  return (
    <GameView
      game={game}
      messages={design?.state.messages ?? []}
      ready={design?.readiness.ready ?? false}
      assumptions={design?.assumptions ?? []}
      {...(active && { activeBuild: { id: build.id, kind: build.kind } })}
      {...(build?.status === 'failed' && { failedBuild: { kind: build.kind } })}
      {...(peek && { sneakPeekKey: peek.bundleKey })}
      launchWaiting={game.launchRequestedAt !== null}
      {...(error && { error })}
    />
  );
}
