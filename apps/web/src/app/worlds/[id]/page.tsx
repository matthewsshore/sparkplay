import { redirect } from 'next/navigation';
import {
  canAskForChange,
  chosenPicture,
  worldNextStep,
  worldStep,
  type WorldStepId,
} from '@sparkplay/pixel';
import { bundleUrl } from '@/components/game-frame';
import { WorldView, type WorldScreen } from '@/components/world-view';
import { getDb } from '@/db/client';
import { requireKid } from '@/kid/server';
import { answersOf, getWorld, roundsOf, stepsFor, type WorldRow } from '@/worlds/worlds';
import type { Kid } from '@/family/family';

export const dynamic = 'force-dynamic';

/** A kid's world: its cards, picture rounds, build, or the world itself. */
export default async function WorldPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const kid = await requireKid();
  const world = await getWorld(await getDb(), kid, id);
  if (!world) redirect('/worlds');
  return (
    <WorldView worldId={world.id} title={world.title} screen={screenFor(kid, world, query.step)} />
  );
}

function screenFor(kid: Kid, world: WorldRow, asked?: string): WorldScreen {
  const rounds = roundsOf(world);
  switch (world.status) {
    case 'cards': {
      const steps = stepsFor(kid);
      const answers = answersOf(world);
      const id = steps.includes(asked as WorldStepId)
        ? (asked as WorldStepId)
        : (worldNextStep(kid.age, answers) ?? steps.at(-1)!);
      const index = steps.indexOf(id);
      const answer = answers[id];
      return {
        kind: 'cards',
        step: worldStep(id),
        index,
        total: steps.length,
        picked: answer && 'pick' in answer ? answer.pick : [],
        ...(index > 0 && { previous: steps[index - 1] }),
      };
    }
    case 'drawing':
      return { kind: 'drawing', round: rounds.rounds.length + 1 };
    case 'pictures':
      return { kind: 'pictures', rounds, canChange: canAskForChange(rounds) };
    case 'building':
      return { kind: 'building' };
    case 'ready': {
      const picture = chosenPicture(rounds)?.url;
      return {
        kind: 'ready',
        src: bundleUrl(`${world.id}/${world.buildId}`),
        ...(picture && { picture }),
      };
    }
    case 'failed':
      return { kind: 'failed', error: world.error ?? '' };
  }
}
