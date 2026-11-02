import { redirect } from 'next/navigation';
import { EDIT_REPLIES } from '@sparkplay/pixel';
import { TweakView } from '@/components/launched-view';
import { getDb } from '@/db/client';
import { gameAllowance, launchAllowance } from '@/kid/allowances';
import { getEditState } from '@/kid/edits';
import { latestBuild } from '@/kid/games';
import { requireGame } from '@/kid/server';
import { heroWord } from '@/kid/words';

export const dynamic = 'force-dynamic';

const YES_REPLIES = new Set<string>(Object.values(EDIT_REPLIES.yes));

/** Screen 7 (docs/design): asking Pixel for a change after launch. */
export default async function TweakPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; newGame?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { kid, game } = await requireGame(id);
  if (game.status !== 'launched' || !game.launchSpec) redirect(`/games/${game.id}`);
  const db = await getDb();
  const [edit, build, perGame, launches] = await Promise.all([
    getEditState(db, kid, game),
    latestBuild(db, game),
    gameAllowance(db, game.id),
    launchAllowance(db, kid.id),
  ]);
  const messages = edit?.messages ?? [];
  const active = build && (build.status === 'queued' || build.status === 'running');
  const lastKid = messages.filter((m) => m.from === 'kid').at(-1)?.text;
  const lastPixel = messages.filter((m) => m.from === 'pixel').at(-1)?.text ?? '';
  const spec = game.launchSpec;
  const hero = heroWord(spec.core.hero.name?.value ?? spec.core.hero.role.value);
  const carry = [
    { label: hero ? `Your ${hero}` : 'Your hero', color: '#5b8cff' },
    ...(spec.flavor.setting ? [{ label: 'Your world', color: '#ffb067' }] : []),
    ...(spec.flavor.music ? [{ label: 'Your music', color: '#ff8a2b' }] : []),
  ];
  return (
    <TweakView
      game={game}
      editsLeft={perGame.edits.left}
      editsLimit={perGame.edits.limit}
      launchesLeft={launches.left}
      messages={messages}
      {...(edit?.pending && {
        pending: { category: edit.pending.category, summary: edit.pending.summary },
      })}
      {...(query.newGame && lastKid && { newGame: { idea: lastKid, carry } })}
      {...(active && { activeBuild: { id: build.id, kind: build.kind } })}
      failedEdit={build?.kind === 'edit' && build.status === 'failed'}
      justBuilt={build?.kind === 'edit' && build.status === 'passed' && YES_REPLIES.has(lastPixel)}
      {...(query.error && { error: query.error })}
    />
  );
}
