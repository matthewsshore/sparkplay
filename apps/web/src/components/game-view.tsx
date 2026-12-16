/**
 * The game screen before launch, as the screens in docs/design:
 *
 * - the journey: Pixel's open question, then a gallery for each thing it needs (`journey-view.tsx`);
 * - planning (2): chat with Pixel, the game plan card, tap-to-answer choices;
 * - ready (3): the plan, and "Looks good!" (the Game Director reads it);
 * - the Director's questions as tap cards, then the game card with "Build my game!";
 * - building (4): name the game (`name-game.tsx`), the robot crew show (`build-show.tsx`), the
 *   checklist, and Real photo or made by AI? (`real-or-ai.tsx`);
 * - sneak peek (5): only older games have one; play it, then launch;
 * - out of launches (9): ask a grown-up.
 */
import Link from 'next/link';
import { KID_WORDS_MAX, type PlanSummary } from '@sparkplay/pixel';
import {
  askForLaunchesAction,
  chatAction,
  directorAction,
  launchAction,
  sneakPeekAction,
} from '@/app/games/actions';
import { BuildProgress } from './build-progress';
import { BuildShow } from './build-show';
import { NameGame } from './name-game';
import { WordsBox } from './words-box';
import { RealOrAi } from './real-or-ai';
import { TitleCard } from './title-card';
import type { TitleCardData } from '@/kid/title-styles';
import { defaultSteps } from './build-steps';
import { ErrorNote } from './form';
import { GameFrame } from './game-frame';
import { GameThumb, type ThumbInfo } from './game-thumb';
import type { JourneyState } from '@/kid/journey-screen';
import { JourneyView } from './journey-view';
import { MadeView, type MadeScreen } from './made-view';
import type { MadeKind } from '@/kid/made';
import { CardPicture } from './card-picture';
import { Icon } from './icon';
import { KidButton } from './kid-button';
import { PendingButton } from './pending-button';
import { Chip, FinePrint, KidShell, PixelAvatar, TopBar } from './kid/ui';
import { PixelCharacter } from './pixel-character';
import { ReadAloud } from './read-aloud';
import { ScrollToLatest } from './scroll-to-latest';
import { AutoSpeak, TalkToggle } from './pixel-voice';
import { VoiceButton } from './voice-button';

export interface GameViewProps {
  game: { id: string; title: string; status: 'draft' | 'sneak-peek' | 'launched' | 'archived' };
  messages: { from: 'kid' | 'pixel'; text: string; choices?: string[] }[];
  plan: PlanSummary;
  ready: boolean;
  thumb: ThumbInfo;
  /** Words for the build checklist ("dragon", "storm clouds"). */
  words?: { hero?: string; extras?: string };
  /** A queued or running build. */
  activeBuild?: { id: string; kind: string };
  /** The latest build, when it failed. */
  failedBuild?: { kind: string };
  sneakPeekKey?: string;
  /** The sneak peek is a landscape game (3D walk-around): framed wide. */
  peekWide?: boolean;
  /** The launch is waiting for a grown-up's OK. */
  launchWaiting?: boolean;
  allowance: {
    sneakPeeksLeft: number;
    launchesLeft: number;
    launchLimit: number;
    asked: boolean;
    /** "December 1" */
    resetsOn: string;
  };
  /** Where the kid is in the journey: the open question, or the gallery for what Pixel needs. */
  guided?: { state: JourneyState; asked?: string };
  /** The kid is making their own hero or world (says it, then picks a picture). */
  made?: { what: MadeKind; screen: MadeScreen };
  /** The picture of the world the kid made, shown on the plan. */
  worldPicture?: string;
  /** The hero's picture card (games made with the cards). */
  hero?: { picture: string; label: string };
  /** The Game Director, once it has read the ready plan: its question, or its idea. */
  director?: { question?: { question: string; choices: string[] }; concept?: string };
  /** Show the chat even when the plan is ready or a sneak peek exists (`?chat=1`). */
  chat?: boolean;
  /** The kid just tried to launch with none left (`?outOfLaunches=1`). */
  outOfLaunches?: boolean;
  /** Text to start the message box with (from a "Change" link). */
  say?: string;
  /** Bumped by "Play again" to restart the sneak peek. */
  replay?: number;
  error?: string;
  /** The title card: named while the game builds, shown when it's ready. */
  titleCard?: TitleCardData;
  /** The kid's age (the parent entered it): shorter words for 5-8 year olds. */
  kidAge?: number;
}

export function GameView(props: GameViewProps) {
  const { game, activeBuild, sneakPeekKey } = props;
  if (game.status === 'launched') return <Launched {...props} />;
  if (activeBuild) return <Building {...props} build={activeBuild} />;
  if (props.outOfLaunches && game.status !== 'archived') return <OutOfLaunches {...props} />;
  if (game.status === 'sneak-peek' && sneakPeekKey && !props.chat)
    return <SneakPeek {...props} peekKey={sneakPeekKey} />;
  if (game.status === 'draft' && props.made && !props.chat)
    return (
      <MadeView
        gameId={game.id}
        what={props.made.what}
        screen={props.made.screen}
        error={props.error}
      />
    );
  if (game.status === 'draft' && props.guided && !props.chat && !props.failedBuild)
    return (
      <JourneyView
        gameId={game.id}
        state={props.guided.state}
        {...(props.guided.asked && { asked: props.guided.asked })}
        error={props.error}
      />
    );
  const planned = game.status === 'draft' && props.ready && !props.chat;
  if (planned && props.director?.question && !props.failedBuild)
    return <DirectorAsks {...props} question={props.director.question} />;
  if (planned && props.director && !props.director.question) return <GameCard {...props} />;
  if (planned && !props.failedBuild) return <Ready {...props} />;
  return <Planning {...props} />;
}

function Planning(props: GameViewProps) {
  const { game, messages, plan } = props;
  const last = messages.at(-1);
  const choices = last?.from === 'pixel' ? (last.choices ?? []) : [];
  return (
    <KidShell>
      <TopBar
        back="/games"
        backLabel="Back to games"
        title="Pixel"
        subtitle={game.title === 'My new game' ? 'Game designer' : game.title}
        leading={<PixelAvatar />}
        trailing={<TalkToggle />}
      />
      <AutoSpeak text={last?.from === 'pixel' ? last.text : ''} />
      {/* On computers: the chat on the left, the game plan beside it. */}
      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8">
        <section
          aria-label="Game plan"
          className="mx-4 mt-3 flex flex-col gap-2.5 rounded-[14px] border border-line bg-surface p-3 lg:sticky lg:top-28 lg:col-start-2 lg:row-start-1 lg:mx-0 lg:mt-6 lg:gap-3 lg:p-5"
          data-testid="game-plan"
        >
          <div className="flex items-center justify-between">
            <span className="font-display text-[15px] font-bold">Game plan</span>
            <span className="text-xs font-semibold text-sky-soft">
              {plan.filled} of {plan.mustHaves.length} must-haves
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {plan.mustHaves.map((m) => (
              <Chip key={m.label} tone={m.value ? 'done' : 'missing'}>
                {m.label}: {m.value ?? '?'}
              </Chip>
            ))}
            {plan.extras.map((x) => (
              <Chip key={x} tone="extra">
                Extra: {x}
              </Chip>
            ))}
          </div>
          {props.ready && game.status === 'draft' && (
            <Link
              href={`/games/${game.id}`}
              className="flex min-h-target-sm items-center justify-center gap-2 rounded-xl bg-spark font-semibold text-on-spark"
            >
              <Icon name="sparkle" className="size-5" /> Ready! See the plan
            </Link>
          )}
          {game.status === 'sneak-peek' && (
            <Link
              href={`/games/${game.id}`}
              className="flex min-h-target-sm items-center justify-center gap-2 rounded-xl border-[1.5px] border-sky font-semibold text-sky-soft"
            >
              <Icon name="play" className="size-5" /> Back to my sneak peek
            </Link>
          )}
        </section>

        <div className="flex flex-1 flex-col lg:col-start-1 lg:row-start-1 lg:min-h-[calc(100dvh-90px)]">
          <div className="flex flex-1 flex-col gap-2.5 p-4 lg:px-0 lg:pt-6">
            {props.failedBuild && (
              <div
                role="alert"
                data-testid="build-failed"
                className="flex flex-col gap-3 rounded-card bg-coral/15 px-4 py-3 text-[15px]"
              >
                <p>
                  Oops! The builders got stuck on your{' '}
                  {props.failedBuild.kind === 'launch' ? 'game' : 'sneak peek'}. Try again, or tell
                  Pixel to change something.
                </p>
                {/* A failed game can be built again from the same plan and design. */}
                {props.failedBuild.kind === 'launch' && game.status === 'draft' && (
                  <form action={launchAction} className="lg:max-w-xs">
                    <input type="hidden" name="gameId" value={game.id} />
                    <KidButton type="submit" icon="sparkle" label="Try again" wide />
                  </form>
                )}
                {props.failedBuild.kind === 'sneak-peek' &&
                  props.ready &&
                  game.status === 'draft' &&
                  props.allowance.sneakPeeksLeft > 0 && (
                    <form action={sneakPeekAction} className="lg:max-w-xs">
                      <input type="hidden" name="gameId" value={game.id} />
                      <KidButton type="submit" icon="sparkle" label="Try again" wide />
                    </form>
                  )}
              </div>
            )}
            <ErrorNote error={props.error} />
            <ScrollToLatest count={messages.length} />
            <ol className="flex flex-col gap-2.5" aria-label="Chat with Pixel">
              {messages.map((m, i) => (
                <li
                  key={i}
                  id={i === messages.length - 1 ? 'latest' : undefined}
                  className={`max-w-[80%] px-3.5 py-2.5 text-[15px] leading-relaxed lg:max-w-[75%] lg:px-4 lg:py-3 lg:text-[17px] ${
                    m.from === 'pixel'
                      ? 'self-start rounded-[14px] rounded-bl-[4px] bg-surface-raised'
                      : 'self-end rounded-[14px] rounded-br-[4px] bg-sky text-on-sky'
                  }`}
                >
                  <span className="sr-only">{m.from === 'pixel' ? 'Pixel: ' : 'You: '}</span>
                  {m.text}
                  {m.from === 'pixel' && (
                    <span className="block">
                      <ReadAloud text={m.text} />
                    </span>
                  )}
                </li>
              ))}
            </ol>
            {choices.length > 0 && (
              <div className="mt-0.5 flex flex-wrap gap-2" data-testid="choices">
                {choices.map((c) => (
                  <form key={c} action={chatAction}>
                    <input type="hidden" name="gameId" value={game.id} />
                    <input type="hidden" name="message" value={c} />
                    <button
                      type="submit"
                      className="flex min-h-target-sm items-center rounded-xl border-[1.5px] border-sky px-3.5 text-sm font-semibold text-sky-soft hover:bg-chip"
                    >
                      {c}
                    </button>
                  </form>
                ))}
              </div>
            )}
          </div>

          <form
            action={chatAction}
            className="sticky bottom-0 flex items-center gap-2.5 border-t border-line bg-bar px-4 pb-6 pt-3 lg:rounded-t-2xl lg:border-x lg:px-5"
          >
            <input type="hidden" name="gameId" value={game.id} />
            {props.chat && <input type="hidden" name="chat" value="1" />}
            <VoiceButton inputId="message" gameId={game.id} />
            <label htmlFor="message" className="sr-only">
              Type your idea
            </label>
            <input
              id="message"
              name="message"
              required
              maxLength={500}
              autoComplete="off"
              defaultValue={props.say ?? ''}
              placeholder="Type your idea…"
              className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink-dim focus:border-sky"
            />
            <button
              type="submit"
              aria-label="Send"
              className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sky text-on-sky hover:brightness-105"
            >
              <Icon name="send" className="size-6" />
            </button>
          </form>
        </div>
      </div>
    </KidShell>
  );
}

function Ready(props: GameViewProps) {
  const { game, plan } = props;
  const changeHref = (what: string) =>
    `/games/${game.id}?chat=1&say=${encodeURIComponent(`Change ${what.split(':')[0]!.toLowerCase()}: `)}`;
  return (
    <KidShell>
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:content-start lg:gap-x-10 lg:px-0 lg:pt-8">
        <Link
          href="/games"
          aria-label="Back to games"
          className="flex size-11 items-center justify-center rounded-xl hover:bg-surface"
        >
          <Icon name="back" className="size-6" />
        </Link>
        <div className="flex items-end gap-2">
          <PixelAvatar />
          <p className="rounded-[14px] rounded-bl-[4px] bg-surface-raised px-3.5 py-2.5 text-[15px]">
            Here&apos;s your plan! Does it look good?
            <AutoSpeak
              text={`Here's your plan for ${game.title}. ${plan.kidIdeas.join('. ')}. Does it look good?`}
            />
            <span className="block">
              <ReadAloud
                text={`Here's your plan for ${game.title}. ${plan.kidIdeas.join('. ')}. Does it look good?`}
              />
            </span>
          </p>
        </div>
        <section
          className="overflow-hidden rounded-card border border-line bg-surface"
          data-testid="ready"
        >
          <GamePicture
            world={props.worldPicture}
            thumb={props.thumb}
            className="h-[140px] lg:h-[220px]"
          />
          <div className="flex flex-col gap-3 p-4">
            <div className="flex items-center gap-3">
              {props.hero?.picture.startsWith('/made/') && (
                // The hero the kid made, as they picked it.
                <CardPicture picture={props.hero.picture} />
              )}
              <h1 className="font-display text-[22px] font-bold lg:text-[32px]">{game.title}</h1>
            </div>
            {plan.kidIdeas.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Your ideas
                </p>
                <ul className="flex flex-col gap-1.5">
                  {plan.kidIdeas.map((idea) => (
                    <li key={idea} className="flex items-start gap-2 text-[15px]">
                      <Icon name="check" className="mt-0.5 size-4 shrink-0 text-mint" />
                      {idea}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {plan.pixelFilled.length > 0 && (
              <div className="border-t border-line pt-3">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Pixel filled in
                </p>
                <ul>
                  {plan.pixelFilled.map((a) => (
                    <li
                      key={a}
                      className="flex min-h-target-sm items-center justify-between gap-3 text-[15px]"
                    >
                      <span>{a}</span>
                      <Link
                        href={changeHref(a)}
                        className="shrink-0 text-sm font-semibold text-sky-soft underline"
                      >
                        Change
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
        <div className="mt-auto flex flex-col gap-2.5 lg:sticky lg:top-8 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:self-start lg:rounded-card lg:border lg:border-line lg:bg-surface lg:p-5">
          <p className="hidden font-display text-xl font-bold lg:block">Ready to build?</p>
          <form action={directorAction}>
            <input type="hidden" name="gameId" value={game.id} />
            <PendingButton icon="sparkle" label="Looks good!" pendingLabel="Pixel is checking…" />
          </form>
          <KidButton
            href={`/games/${game.id}?chat=1`}
            label="Add more ideas first"
            variant="outline"
            wide
          />
          <FinePrint>Pixel&apos;s friend the game director checks your plan next.</FinePrint>
        </div>
      </div>
    </KidShell>
  );
}

/** The Game Director's question for the kid, with tap choices or their own words. */
function DirectorAsks(
  props: GameViewProps & { question: { question: string; choices: string[] } },
) {
  const { game, question } = props;
  return (
    <KidShell width="narrow">
      <div
        className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-5 lg:px-0 lg:pt-8"
        data-testid="director-asks"
      >
        <Link
          href={`/games/${game.id}?chat=1`}
          aria-label="Back to the plan"
          className="flex size-11 items-center justify-center rounded-xl hover:bg-surface"
        >
          <Icon name="back" className="size-6" />
        </Link>
        <div className="flex items-end gap-2">
          <PixelAvatar />
          <p className="rounded-[14px] rounded-bl-[4px] bg-surface-raised px-4 py-3 text-[17px] font-semibold">
            <span className="block text-[15px] font-normal text-ink-muted">
              One more thing before we build!
            </span>
            {question.question}
            <AutoSpeak text={`One more thing before we build! ${question.question}`} />
            <span className="block">
              <ReadAloud text={question.question} />
            </span>
          </p>
        </div>
        <ErrorNote error={props.error} />
        <div className="flex flex-col gap-2.5">
          {question.choices.map((choice) => (
            <form key={choice} action={directorAction}>
              <input type="hidden" name="gameId" value={game.id} />
              <input type="hidden" name="answer" value={choice} />
              <PendingButton variant="choice" label={choice} pendingLabel="Pixel is thinking…" />
            </form>
          ))}
        </div>
        <form action={directorAction} className="flex items-center gap-2.5">
          <input type="hidden" name="gameId" value={game.id} />
          <VoiceButton inputId="director-answer" gameId={game.id} />
          <label htmlFor="director-answer" className="sr-only">
            Something else
          </label>
          <div className="flex min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 focus-within:border-sky">
            <WordsBox
              id="director-answer"
              name="answer"
              max={KID_WORDS_MAX}
              placeholder="Or say something else…"
            />
          </div>
          <button
            type="submit"
            aria-label="Send"
            className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sky text-on-sky"
          >
            <Icon name="send" className="size-6" />
          </button>
        </form>
      </div>
    </KidShell>
  );
}

/** The game card: what the game will be, and "Build my game!". */
function GameCard(props: GameViewProps) {
  const { game, allowance } = props;
  const idea = props.director?.concept ?? props.plan.kidIdeas.join('. ');
  return (
    <KidShell width="narrow">
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-5 lg:px-0 lg:pt-8">
        <Link
          href="/games"
          aria-label="Back to games"
          className="flex size-11 items-center justify-center rounded-xl hover:bg-surface"
        >
          <Icon name="back" className="size-6" />
        </Link>
        <section
          className="overflow-hidden rounded-card border-2 border-sky bg-surface"
          data-testid="game-card"
        >
          <GamePicture
            world={props.worldPicture}
            thumb={props.thumb}
            className="h-[140px] lg:h-[220px]"
          />
          <div className="flex flex-col gap-2 p-4">
            <h1 className="font-display text-[26px] font-bold lg:text-[32px]">{game.title}</h1>
            <p className="text-[17px] leading-relaxed">{idea}</p>
            <AutoSpeak text={`Here's your game! ${game.title}. ${idea}`} />
            <ReadAloud text={`${game.title}. ${idea}`} />
          </div>
        </section>
        <ErrorNote error={props.error} />
        <div className="mt-auto flex flex-col gap-2.5">
          {props.launchWaiting ? (
            <p
              className="rounded-xl bg-surface-raised px-4 py-3 text-center font-semibold"
              data-testid="launch-waiting"
            >
              Waiting for a grown-up to say OK!
            </p>
          ) : (
            <form action={launchAction}>
              <input type="hidden" name="gameId" value={game.id} />
              <KidButton type="submit" icon="launch" label="Build my game!" size="large" wide />
            </form>
          )}
          <KidButton
            href={`/games/${game.id}?chat=1`}
            label="Change something first"
            variant="outline"
            wide
          />
          <FinePrint>
            Uses 1 of your {allowance.launchesLeft} launches left. You can change it after it&apos;s
            built.
          </FinePrint>
        </div>
      </div>
    </KidShell>
  );
}

function Building(props: GameViewProps & { build: { id: string; kind: string } }) {
  const { game, build } = props;
  const what = build.kind === 'launch' ? 'your game' : 'your sneak peek';
  return (
    <KidShell width="narrow">
      <div className="flex flex-1 flex-col items-center gap-5 px-5 pb-6 pt-10 lg:pt-14">
        <div className="flex items-center gap-3 text-center">
          {/* Pixel at work, in its hard hat. */}
          <PixelCharacter mood="building" size={56} />
          <div>
            <h1 className="font-display text-[26px] font-bold">Pixel is building {what}</h1>
            <p className="mt-1 text-[15px] text-ink-muted">{game.title} · a few minutes</p>
          </div>
        </div>
        {props.titleCard && (
          <NameGame gameId={game.id} card={props.titleCard} error={props.error} />
        )}
        <BuildShow />
        <div className="w-full">
          <BuildProgress buildId={build.id} kind={build.kind} steps={defaultSteps(props.words)} />
        </div>
        <RealOrAi seed={game.id} young={(props.kidAge ?? 12) <= 8} />
        <div className="mt-auto flex w-full flex-col gap-2.5 lg:mt-6">
          <FinePrint>You can leave this screen. It keeps building.</FinePrint>
          <KidButton href="/games" label="Back to games" variant="outline" wide />
        </div>
      </div>
    </KidShell>
  );
}

function SneakPeek(props: GameViewProps & { peekKey: string }) {
  const { game, allowance } = props;
  return (
    <KidShell>
      <div className="flex items-center justify-between px-4 pb-3 pt-5 lg:px-0 lg:pb-4">
        <span className="rounded-lg bg-spark px-2.5 py-1 font-display text-xs font-bold tracking-[0.12em] text-on-spark">
          SNEAK PEEK
        </span>
        <Link href="/games" className="text-sm font-semibold text-ink-muted hover:text-ink">
          My games
        </Link>
      </div>
      {/* On computers: the game big on the left, the buttons beside it. */}
      <div className="flex flex-1 flex-col lg:flex-row lg:items-start lg:justify-center lg:gap-8 lg:pb-8">
        <div
          className={`px-4 lg:shrink-0 lg:px-0 ${
            props.peekWide
              ? 'lg:aspect-video lg:w-[min(calc(100vw-460px),calc((100dvh-96px)*16/9))]'
              : 'lg:aspect-[3/4] lg:h-[calc(100dvh-96px)]'
          }`}
          data-testid="sneak-peek"
        >
          <GameFrame
            key={props.replay ?? 0}
            wide={props.peekWide ?? false}
            bundleKey={props.peekKey}
            title={`${game.title} sneak peek`}
            gameId={game.id}
            context="sneak-peek"
          />
        </div>
        <section className="mt-auto flex flex-col gap-3 rounded-t-[22px] border-t border-line bg-surface px-5 pb-6 pt-5 lg:mt-0 lg:w-[380px] lg:shrink-0 lg:rounded-card lg:border">
          <ErrorNote error={props.error} />
          {props.failedBuild?.kind === 'launch' && (
            <p
              role="alert"
              data-testid="build-failed"
              className="rounded-card bg-coral/15 px-4 py-3 text-[15px]"
            >
              Oops! The builders got stuck making your full game. It didn&apos;t use up a launch:
              try again, or change something first.
            </p>
          )}
          <h1 className="font-display text-[22px] font-bold">That&apos;s the sneak peek</h1>
          <p className="text-[15px] text-ink-muted">
            The full game adds more levels, final art, music and a win screen.
          </p>
          {props.launchWaiting ? (
            <p
              className="rounded-xl bg-surface-raised px-4 py-3 text-center font-semibold"
              data-testid="launch-waiting"
            >
              Waiting for a grown-up to say OK!
            </p>
          ) : (
            <form action={launchAction}>
              <input type="hidden" name="gameId" value={game.id} />
              <KidButton type="submit" icon="launch" label="Launch full game" size="large" wide />
            </form>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <KidButton
              href={`/games/${game.id}?chat=1`}
              label="Change something"
              variant="skyOutline"
              className="whitespace-nowrap px-3 text-sm"
            />
            <KidButton
              href={`/games/${game.id}?replay=${(props.replay ?? 0) + 1}`}
              label="Play again"
              variant="outline"
            />
          </div>
          <FinePrint>
            Uses 1 of your {allowance.launchesLeft} launches left. After launch, the main idea is
            locked.
          </FinePrint>
        </section>
      </div>
    </KidShell>
  );
}

function OutOfLaunches(props: GameViewProps) {
  const { game, allowance } = props;
  const tiles = Math.min(allowance.launchLimit, 8);
  return (
    <KidShell width="narrow">
      <div className="flex flex-1 flex-col px-5 pb-6 pt-5" data-testid="out-of-launches">
        <Link
          href={`/games/${game.id}`}
          aria-label="Close"
          className="flex size-11 items-center justify-center rounded-xl hover:bg-surface"
        >
          <Icon name="close" className="size-6" />
        </Link>
        <div className="mt-8 flex justify-center gap-2.5" aria-hidden="true">
          {Array.from({ length: tiles }, (_, i) => (
            <span
              key={i}
              className={`h-16 w-11 rounded-xl ${i === tiles - 1 ? 'bg-spark' : 'bg-sky'}`}
            />
          ))}
        </div>
        <h1 className="mt-6 text-center font-display text-[26px] font-bold leading-tight">
          All {allowance.launchLimit} launches used this month
        </h1>
        <p className="mt-3 text-center text-[15px] text-ink-muted">
          {game.title} is saved and ready to go. Ask a grown-up for more launches, or they reset on{' '}
          {allowance.resetsOn}.
        </p>
        <div className="mt-auto flex flex-col gap-2.5">
          {allowance.asked ? (
            <p
              className="rounded-xl bg-surface-raised px-4 py-3 text-center font-semibold"
              data-testid="asked"
            >
              Asked! Your grown-up will see it in Sparkplay.
            </p>
          ) : (
            <form action={askForLaunchesAction}>
              <input type="hidden" name="gameId" value={game.id} />
              <KidButton type="submit" label="Ask a grown-up" size="large" wide />
            </form>
          )}
          <KidButton
            href={`/games/${game.id}`}
            label={game.status === 'sneak-peek' ? 'Play my sneak peek' : 'Back to my game'}
            variant="outline"
            wide
          />
          <FinePrint>Your grown-up gets a request in Sparkplay. Nothing is bought here.</FinePrint>
        </div>
      </div>
    </KidShell>
  );
}

function Launched(props: GameViewProps) {
  const card = props.titleCard;
  return (
    <KidShell nav="games">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-5 text-center">
        {card?.style ? (
          // The title card the kid made while it built.
          <TitleCard name={props.game.title} style={card.style} art={card.art} />
        ) : (
          <PixelAvatar size="lg" />
        )}
        <h1 className="font-display text-[26px] font-bold">{props.game.title} is live!</h1>
        <KidButton href={`/play/${props.game.id}`} icon="play" label="Play it" size="large" wide />
      </div>
    </KidShell>
  );
}

/** The top of a plan or game card: the world the kid made, as they picked it, else the thumbnail. */
function GamePicture(props: {
  world: string | undefined;
  thumb: Parameters<typeof GameThumb>[0]['info'];
  className: string;
}) {
  return props.world ? (
    // eslint-disable-next-line @next/next/no-img-element -- drawn pictures
    <img src={props.world} alt="Your world" className={`${props.className} w-full object-cover`} />
  ) : (
    <GameThumb info={props.thumb} className={`${props.className} rounded-none`} />
  );
}
