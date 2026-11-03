import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GameFrame } from '@/components/game-frame';
import { Icon } from '@/components/icon';
import { getDb } from '@/db/client';
import { requireGame } from '@/kid/server';
import { playableVersions } from '@/kid/versions';

export const dynamic = 'force-dynamic';

/** The launched game, full screen (still in its sandboxed frame). */
export default async function GameScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { game } = await requireGame(id);
  if (game.status !== 'launched') redirect(`/games/${game.id}`);
  const [current] = await playableVersions(await getDb(), game);
  if (!current) redirect(`/games/${game.id}`);
  return (
    <main className="relative flex h-dvh flex-col bg-black">
      <Link
        href={`/play/${game.id}`}
        aria-label="Close the game"
        className="absolute left-3 top-3 z-10 flex size-11 items-center justify-center rounded-xl bg-deep/80 text-ink"
      >
        <Icon name="close" className="size-6" />
      </Link>
      <GameFrame bundleKey={current.version.bundleKey} title={game.title} fill />
    </main>
  );
}
