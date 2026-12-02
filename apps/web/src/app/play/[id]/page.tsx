import { redirect } from 'next/navigation';
import { planSummary } from '@sparkplay/pixel';
import { coverUrl } from '@/builds/cover-url';
import { thumbInfo } from '@/components/game-thumb';
import { LaunchedView } from '@/components/launched-view';
import { getDb } from '@/db/client';
import { gameAllowance } from '@/kid/allowances';
import { requireGame } from '@/kid/server';
import { and, eq, inArray } from 'drizzle-orm';
import { builds } from '@/db/schema';
import { playableVersions, versionLabel, type VersionEntry } from '@/kid/versions';
import { heroWord, tweakSuggestions } from '@/kid/words';

export const dynamic = 'force-dynamic';

const day = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });

/** Screen 6 (docs/design): the launched game's home. */
export default async function PlayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const { game } = await requireGame(id);
  if (game.status !== 'launched' || !game.launchSpec) redirect(`/games/${game.id}`);
  const db = await getDb();
  const [history, allowance] = await Promise.all([
    playableVersions(db, game),
    gameAllowance(db, game.id),
  ]);
  const current = history[0];
  if (!current) redirect(`/games/${game.id}`);
  // Pixel only says it's still working on the full version while it really is.
  const [working] = await db
    .select({ id: builds.id })
    .from(builds)
    .where(
      and(
        eq(builds.gameId, game.id),
        eq(builds.background, true),
        inArray(builds.status, ['queued', 'running']),
      ),
    );
  const note = pixelNote(current, Boolean(working));
  const launched = history.find((e) => e.version.kind === 'launch') ?? current;
  const locked = planSummary(game.launchSpec).mustHaves;
  const pick = (label: string) => locked.find((m) => m.label === label)?.value;
  const hero = heroWord(game.launchSpec.core.hero.role.value);
  const parts = [
    hero && `the ${hero}`,
    pick('Controls'),
    pick('How you win') && `${pick('How you win')} to win`,
  ].filter((p): p is string => Boolean(p));
  const cover = coverUrl(current.version.bundleKey);
  const lockedText =
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1)!}` : (parts[0] ?? '');
  return (
    <LaunchedView
      game={game}
      thumb={{
        ...thumbInfo(current.version.spec, game.id),
        ...(cover && { image: cover }),
      }}
      launchedOn={day.format(launched.version.createdAt)}
      versions={history.map((e) => ({
        id: e.version.id,
        number: e.version.number,
        label: versionLabel(e),
      }))}
      editsLeft={allowance.edits.left}
      editsLimit={allowance.edits.limit}
      locked={lockedText || 'the main idea'}
      suggestions={tweakSuggestions(current.version.spec)}
      {...(note && { pixelNote: note })}
      {...(error && { error })}
    />
  );
}

/** What Pixel tells the kid about the version they're playing. */
function pixelNote(entry: VersionEntry, working: boolean): string | undefined {
  if (entry.background) return 'I finished the full version of your game! Go play it!';
  if (!entry.rescue) return undefined;
  const still = working ? " I'm still working on the full version." : '';
  return entry.rescue.how === 'simpler'
    ? `Your game is ready! I made one part simpler so it works: ${entry.rescue.note}${still}`
    : `${entry.rescue.note}${still}`;
}
