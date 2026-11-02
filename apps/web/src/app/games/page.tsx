import Link from 'next/link';
import type { Metadata } from 'next';
import { ErrorNote } from '@/components/form';
import { Icon } from '@/components/icon';
import { KidButton } from '@/components/kid-button';
import { getDb } from '@/db/client';
import { listGames, type Game } from '@/kid/games';
import { requireKid } from '@/kid/server';
import { createGameAction } from './actions';

export const metadata: Metadata = { title: 'My games · Sparkplay' };
export const dynamic = 'force-dynamic';

const STATUS: Record<Game['status'], { label: string; className: string }> = {
  draft: { label: 'Planning', className: 'bg-surface-raised text-ink' },
  'sneak-peek': { label: 'Sneak peek', className: 'bg-sky text-on-sky' },
  launched: { label: 'Launched', className: 'bg-spark text-on-spark' },
  archived: { label: 'Archived', className: 'bg-surface-raised text-ink-muted' },
};

export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const kid = await requireKid();
  const games = await listGames(await getDb(), kid);
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-8 px-4 py-10 sm:px-8">
      <div>
        <KidButton href="/" icon="home" label="Home" variant="quiet" />
      </div>
      <h1 className="font-display text-3xl font-bold">{kid.name}&apos;s games</h1>
      <ErrorNote error={error} />
      <form action={createGameAction}>
        <KidButton type="submit" icon="plus" label="Make a new game" size="large" />
      </form>
      {games.length === 0 ? (
        <p className="text-ink-muted">No games yet. Make your first one!</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {games.map((game) => (
            <li key={game.id}>
              <Link
                href={game.status === 'launched' ? `/play/${game.id}` : `/games/${game.id}`}
                className="flex min-h-target-lg flex-col gap-3 rounded-card bg-surface p-5 hover:bg-surface-raised"
              >
                <span className="flex items-center gap-3 font-display text-2xl font-semibold">
                  <Icon
                    name={game.status === 'launched' ? 'play' : 'chat'}
                    className="size-7 text-spark"
                  />
                  {game.title}
                </span>
                <span
                  className={`self-start rounded-full px-3 py-1 text-sm font-semibold ${STATUS[game.status].className}`}
                >
                  {STATUS[game.status].label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
