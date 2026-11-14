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
    <main className="relative flex h-dvh flex-col bg-black lg:items-center lg:justify-center lg:bg-night">
      <Link
        href={`/play/${game.id}`}
        aria-label="Close the game"
        className="absolute left-3 top-3 z-10 flex size-11 items-center justify-center rounded-xl bg-deep/80 text-ink"
      >
        <Icon name="close" className="size-6" />
      </Link>
      {/* On computers the (tall) game sits framed in the middle of the screen. */}
      <div className="flex flex-1 flex-col lg:aspect-[3/4] lg:h-[calc(100dvh-48px)] lg:flex-none lg:overflow-hidden lg:rounded-card lg:border lg:border-line lg:shadow-2xl">
        <GameFrame
          bundleKey={current.version.bundleKey}
          title={game.title}
          fill
          gameId={game.id}
          context="game"
        />
      </div>
    </main>
  );
}
