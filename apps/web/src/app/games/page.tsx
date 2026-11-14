import Link from 'next/link';
import type { Metadata } from 'next';
import { ErrorNote } from '@/components/form';
import { GameThumb, thumbInfo } from '@/components/game-thumb';
import { Icon } from '@/components/icon';
import { Avatar, KidShell, ProgressBar, StatusBadge } from '@/components/kid/ui';
import { coverUrl } from '@/builds/cover-url';
import { conversations, versions } from '@/db/schema';
import { getDb } from '@/db/client';
import { launchAllowance } from '@/kid/allowances';
import { listGames } from '@/kid/games';
import { requireKid } from '@/kid/server';
import type { GameSpecDraft } from '@sparkplay/spec';
import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import { createGameAction } from './actions';

export const metadata: Metadata = { title: 'My games · Sparkplay' };
export const dynamic = 'force-dynamic';

/** Screen 1 (docs/design): welcome, launches left, create a game, your games. */
export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const kid = await requireKid();
  const db = await getDb();
  const [games, allowance] = await Promise.all([listGames(db, kid), launchAllowance(db, kid.id)]);
  const drafts = games.length
    ? await db
        .select({ gameId: conversations.gameId, draft: conversations.draft })
        .from(conversations)
        .where(
          and(
            inArray(
              conversations.gameId,
              games.map((g) => g.id),
            ),
            eq(conversations.phase, 'design'),
          ),
        )
    : [];
  const draftOf = (id: string): GameSpecDraft | undefined =>
    drafts.find((d) => d.gameId === id)?.draft ?? undefined;
  // Launched games show a frame of the game itself (the current version's cover).
  const launched = games.filter((g) => g.status === 'launched').map((g) => g.id);
  const playable = launched.length
    ? await db
        .select({ gameId: versions.gameId, bundleKey: versions.bundleKey })
        .from(versions)
        .where(and(inArray(versions.gameId, launched), ne(versions.kind, 'sneak-peek')))
        .orderBy(desc(versions.number))
    : [];
  const thumbOf = (id: string) => {
    const key = playable.find((v) => v.gameId === id)?.bundleKey;
    const image = key ? coverUrl(key) : undefined;
    return { ...thumbInfo(draftOf(id), id), ...(image && { image }) };
  };

  return (
    <KidShell nav="games">
      <header className="flex items-center justify-between px-5 pb-2 pt-7 lg:px-0 lg:pt-12">
        <div className="flex flex-col gap-1">
          <p className="font-display text-[13px] font-bold tracking-[0.12em] text-ink-muted">
            SPARKPLAY
          </p>
          <h1 className="font-display text-[26px] font-bold leading-tight lg:text-[40px]">
            Welcome back, {kid.name}
          </h1>
        </div>
        <Link href="/" aria-label="Switch player">
          <Avatar name={kid.name} size="lg" />
        </Link>
      </header>

      <div className="lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center lg:gap-6">
        <div
          className="mx-5 mt-2 flex flex-col gap-1.5 lg:order-2 lg:mx-0 lg:mt-0 lg:rounded-card lg:border lg:border-line lg:bg-surface lg:p-5"
          data-testid="launch-allowance"
        >
          <div className="flex justify-between text-[13px] font-medium text-ink-muted">
            <span>Launches this month</span>
            <span className="font-semibold text-ink">
              {allowance.left} of {allowance.limit} left
            </span>
          </div>
          <ProgressBar
            value={allowance.left}
            max={allowance.limit}
            label="Launches left this month"
          />
        </div>

        <form action={createGameAction} className="mx-5 mt-4 lg:order-1 lg:mx-0 lg:mt-0">
          <button
            type="submit"
            className="flex w-full items-center gap-3.5 rounded-[18px] bg-spark p-[18px] text-left text-on-spark transition hover:brightness-105 active:scale-[0.99] lg:p-6"
          >
            <span className="flex size-[52px] shrink-0 items-center justify-center rounded-[14px] bg-deep text-spark">
              <Icon name="plus" className="size-7" />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="font-display text-[21px] font-bold lg:text-[26px]">
                Create a game
              </span>
              <span className="text-sm font-medium lg:text-base">Tell Pixel your idea</span>
            </span>
          </button>
        </form>
      </div>

      <div className="mx-5 mt-4 lg:mx-0">
        <ErrorNote error={error} />
      </div>

      <div className="mx-5 mb-3 mt-6 flex items-baseline justify-between lg:mx-0 lg:mb-4 lg:mt-10">
        <h2 className="font-display text-xl font-bold lg:text-2xl">Your games</h2>
        <p className="text-[13px] font-medium text-ink-muted">
          {games.length} {games.length === 1 ? 'game' : 'games'}
        </p>
      </div>

      {games.length === 0 ? (
        <p className="mx-5 rounded-card border border-dashed border-line p-6 text-center text-ink-muted lg:mx-0 lg:p-12 lg:text-lg">
          No games yet. Make your first one with Pixel!
        </p>
      ) : (
        <ul
          className="grid grid-cols-2 gap-3 px-5 pb-6 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5 lg:px-0 lg:pb-12"
          data-testid="game-list"
        >
          {games.map((game) => (
            <li key={game.id}>
              <Link
                href={game.status === 'launched' ? `/play/${game.id}` : `/games/${game.id}`}
                className="flex h-full flex-col gap-2 rounded-card border border-line bg-surface p-2 transition hover:border-sky"
              >
                <GameThumb info={thumbOf(game.id)} />
                <span className="px-1 text-[15px] font-semibold leading-tight">{game.title}</span>
                <span className="mx-1 mb-1">
                  <StatusBadge status={game.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </KidShell>
  );
}
