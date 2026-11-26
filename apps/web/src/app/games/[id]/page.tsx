import {
  guidedStep,
  HEROES,
  MAKE_OWN,
  nextJourneyStep,
  planSummary,
  stepsFor,
  type GuidedStepId,
  type PixelState,
} from '@sparkplay/pixel';
import type { JourneyScreen } from '@/components/journey-view';
import type { PixelMood } from '@/components/pixel-character';
import { directorFor } from '@/kid/director';
import { isGuidedWords } from '@/kid/guided';
import { thumbInfo } from '@/components/game-thumb';
import { GameView } from '@/components/game-view';
import { isWideGame } from '@/builds';
import { getDb } from '@/db/client';
import { gameAllowance, launchAllowance, resetsOn } from '@/kid/allowances';
import { getDesign, latestBuild, latestVersion } from '@/kid/games';
import { requireGame } from '@/kid/server';
import type { MadeScreen } from '@/components/made-view';
import { chosenPicture, MAX_MADE_ROUNDS, picking, readMade, type Made } from '@/kid/made';
import { heroWord } from '@/kid/words';
import { titleCardFor } from '@/kid/title-card';

export const dynamic = 'force-dynamic';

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
    step?: string;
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
  // The title card: named while the game builds, shown when it's ready.
  const titleCard = active || game.status === 'launched' ? await titleCardFor(db, game) : undefined;
  const director = design ? directorFor(design.state, design.spec) : undefined;
  const heroAnswer = design?.state.guided?.hero;
  const heroCard =
    heroAnswer && 'pick' in heroAnswer
      ? HEROES.find((h) => h.id === heroAnswer.pick[0])
      : undefined;
  const madeHero = game.status === 'draft' ? readMade(game.id, 'hero') : undefined;
  const madeWorld = game.status === 'draft' ? readMade(game.id, 'world') : undefined;
  const messages = design?.state.messages ?? [];
  const made = picking(madeHero)
    ? { what: 'hero' as const, screen: madeScreen(madeHero!, messages) }
    : picking(madeWorld)
      ? { what: 'world' as const, screen: madeScreen(madeWorld!, messages) }
      : undefined;
  const chosen = chosenPicture(madeHero);
  const world = chosenPicture(madeWorld);
  const question = director?.questions?.[0];
  // The journey: the open question, then a gallery for each thing Pixel still needs, until the
  // plan is ready (or the kid goes back a step).
  const guided =
    game.status === 'draft' && design && (!design.readiness.ready || query.step)
      ? journeyScreen(design.state, query.step)
      : undefined;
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
      {...(peek && { sneakPeekKey: peek.bundleKey, peekWide: isWideGame(peek.bundleKey) })}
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
      {...(guided && { guided })}
      {...(heroCard && { hero: { picture: heroCard.picture, label: heroCard.label } })}
      {...(chosen && { hero: { picture: chosen.url, label: madeHero?.description ?? 'My hero' } })}
      {...(made && { made })}
      {...(titleCard && { titleCard })}
      kidAge={kid.age}
      {...(world && { worldPicture: world.url })}
      {...(director && {
        director: {
          ...(question && { question: { question: question.question, choices: question.choices } }),
          ...(director.design && { concept: director.design.concept }),
        },
      })}
      outOfLaunches={query.outOfLaunches === '1'}
      {...(query.say && { say: query.say.slice(0, 200) })}
      {...(Number.isFinite(replay) && replay > 0 && { replay })}
      {...(query.error && { error: query.error })}
    />
  );
}

/** The "Make my own" screen for where the kid is (Pixel's last reply when it steered away). */
function madeScreen(made: Made, messages: { from: string; text: string }[]): MadeScreen {
  if (made.status === 'failed') return { kind: 'failed', error: made.error ?? '' };
  if (made.status === 'drawing') return { kind: 'drawing', description: made.description ?? '' };
  const latest = made.rounds.at(-1);
  if (made.status === 'pictures' && latest)
    return {
      kind: 'pictures',
      description: made.description ?? '',
      pictures: latest.pictures,
      round: made.rounds.length,
      maxRounds: MAX_MADE_ROUNDS,
      ...(latest.change && { change: latest.change }),
    };
  const [kidSaid, pixelSaid] = messages.slice(-2);
  const reply =
    kidSaid?.from === 'kid' && isGuidedWords(kidSaid.text) && pixelSaid?.from === 'pixel'
      ? pixelSaid.text
      : undefined;
  return { kind: 'describing', ...(reply && { reply }) };
}

/** Pixel's question for each step, when it isn't answering the kid's words. */
const ASK: Record<string, string> = {
  kind: 'What kind of game is it?',
  style: 'What should it look like?',
  goal: 'How do you win?',
  hero: 'Who are you?',
  place: 'What world are you in?',
  extras: 'Anything to watch out for? Pick up to three!',
};

/**
 * Where the kid is in the journey: the open question (nothing said yet), or the gallery for the
 * next thing Pixel needs (or the step asked for with `?step=`, going back).
 */
function journeyScreen(state: PixelState, asked?: string): JourneyScreen | undefined {
  const answers = state.guided ?? {};
  const kidSpoke = state.messages.some((m) => m.from === 'kid');
  if (!kidSpoke && Object.keys(answers).length === 0)
    return { say: state.messages[0]?.text ?? '', mood: 'hello', open: true, picked: [] };
  const steps = stepsFor();
  const next = nextJourneyStep(state.draft, answers);
  const id = steps.includes(asked as GuidedStepId) ? (asked as GuidedStepId) : next?.id;
  if (!id) return undefined;
  const index = steps.indexOf(id);
  const answer = answers[id];
  const picked = answer && 'pick' in answer ? answer.pick : [];
  const view = guidedStep(id, state.age, answers);
  // "Make my own" is the bar under the gallery; a hero or world the kid named opens on its card.
  const card = next?.id === id ? next.card : undefined;
  const cards = view.cards
    .filter((c) => c.id !== MAKE_OWN.id)
    .sort((a, b) => Number(b.id === card) - Number(a.id === card));
  const step = { ...view, cards };
  const collecting =
    id === 'goal' &&
    answer &&
    'pick' in answer &&
    picked[0]?.startsWith('collect-') &&
    !answer.count;
  const thing = collecting
    ? cards.find((c) => c.id === picked[0])?.label.replace(/^Collect /, '')
    : undefined;
  // Pixel's reply to the kid's own words leads; otherwise it asks the step's question.
  const [kidSaid, pixelSaid] = state.messages.slice(-2);
  const replied =
    kidSaid?.from === 'kid' &&
    pixelSaid?.from === 'pixel' &&
    !asked &&
    state.tappedAfterTurn !== state.turns;
  const question = thing ? `How many ${thing}?` : (ASK[id] ?? view.question);
  const mood: PixelMood = replied ? 'excited' : id === 'style' ? 'thinking' : 'listening';
  return {
    say: replied ? pixelSaid.text : question,
    mood,
    step,
    picked,
    ...(thing && view.counts && { counts: view.counts }),
    ...(next?.id === id && next.named && !next.card && { named: next.named }),
    ...(index > 0 && { previous: steps[index - 1] }),
  };
}
