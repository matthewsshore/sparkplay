import { planSummary } from '@sparkplay/pixel';
import { thumbInfo } from '@/components/game-thumb';
import { GameView } from '@/components/game-view';
import { getDb } from '@/db/client';
import { gameAllowance, launchAllowance, resetsOn } from '@/kid/allowances';
import { getDesign, latestBuild, latestVersion } from '@/kid/games';
import { requireGame } from '@/kid/server';

export const dynamic = 'force-dynamic';

/** "a dragon that flies" -> "dragon" (for "Drawing the dragon"). */
function heroWord(role: string | undefined): string | undefined {
  if (!role) return undefined;
  const noun = role
    .replace(/^(a|an|the|my)\s+/i, '')
    .split(/\s+(?:that|who|which|with|and|in|on)\s+/i)[0]!
    .trim();
  return noun.split(/\s+/).length <= 3 && noun.length <= 24 ? noun : undefined;
}

export default async function GamePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string;
    chat?: string;
    say?: string;
    replay?: string;
    outOfLaunches?: string;
  }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { kid, game } = await requireGame(id);
  const db = await getDb();
  const [design, build, peek, perGame, launches] = await Promise.all([
    getDesign(db, game),
    latestBuild(db, game),
    latestVersion(db, game, 'sneak-peek'),
    gameAllowance(db, game.id),
    launchAllowance(db, kid.id),
  ]);
  const draft = design?.state.draft;
  const plan = planSummary(draft ?? { specVersion: 1, core: {}, flavor: {}, notes: [] });
  const active = build && (build.status === 'queued' || build.status === 'running');
  const hero = heroWord(draft?.core.hero?.role?.value);
  const extras = [...(draft?.flavor.hazards?.value ?? []), ...(draft?.flavor.enemies?.value ?? [])]
    .map((x) => x.name)
    .slice(0, 2)
    .join(' and ');
  const replay = Number(query.replay);
  return (
    <GameView
      game={game}
      messages={design?.state.messages ?? []}
      plan={plan}
      ready={design?.readiness.ready ?? false}
      thumb={thumbInfo(draft, game.id)}
      words={{ ...(hero && { hero }), ...(extras && { extras }) }}
      {...(active && { activeBuild: { id: build.id, kind: build.kind } })}
      {...(build?.status === 'failed' && { failedBuild: { kind: build.kind } })}
      {...(peek && { sneakPeekKey: peek.bundleKey })}
      launchWaiting={game.launchRequestedAt !== null}
      allowance={{
        sneakPeeksLeft: perGame.sneakPeeks.left,
        launchesLeft: launches.left,
        launchLimit: launches.limit,
        asked: launches.asked,
        resetsOn: new Intl.DateTimeFormat('en', {
          month: 'long',
          day: 'numeric',
          timeZone: 'UTC',
        }).format(resetsOn()),
      }}
      chat={query.chat === '1'}
      outOfLaunches={query.outOfLaunches === '1'}
      {...(query.say && { say: query.say.slice(0, 200) })}
      {...(Number.isFinite(replay) && replay > 0 && { replay })}
      {...(query.error && { error: query.error })}
    />
  );
}
