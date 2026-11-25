/**
 * Making a game by talking (the talk-first journey, 2026-11-25): Pixel asks "Tell me a little bit
 * about the game you want to play!", then shows a gallery for the next thing it still needs
 * (`nextJourneyStep`), with a "Make my own" bar under it for the kid's own idea. The same at
 * every age. Every tap is a small form, so it works without scripts and the plan is saved on
 * each step.
 */
import Link from 'next/link';
import type { GuidedCard, GuidedStepId, GuidedStepView } from '@sparkplay/pixel';
import { chatAction, guidedAction, madeAction } from '@/app/games/actions';
import { CardPicture } from './card-picture';
import { ErrorNote } from './form';
import { Icon } from './icon';
import { KidShell, PixelAvatar, TopBar } from './kid/ui';
import { PixelCharacter, type PixelMood } from './pixel-character';
import { AutoSpeak, TalkToggle } from './pixel-voice';
import { ReadAloud } from './read-aloud';
import { VoiceButton } from './voice-button';

export interface JourneyScreen {
  /** What Pixel says: its reply to the kid's words, or the step's question. */
  say: string;
  mood: PixelMood;
  /** The open question: the kid hasn't told Pixel anything yet. */
  open?: boolean;
  /** The gallery for the next thing Pixel needs. */
  step?: GuidedStepView;
  /** Cards already picked on this step. */
  picked: string[];
  /** A collect goal is picked: how many. */
  counts?: readonly number[];
  /** Who you are or the world, in the kid's words (the "Make my own" bar starts with them). */
  named?: string;
  /** The step before, to go back to. */
  previous?: GuidedStepId;
}

function Hidden({ gameId, action, step }: { gameId: string; action: string; step?: string }) {
  return (
    <>
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="action" value={action} />
      {step && <input type="hidden" name="step" value={step} />}
    </>
  );
}

/** The magic wand on the "Make my own" bar. */
function Wand() {
  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-full text-xl shadow-[0_0_14px_rgba(255,138,43,0.45)]"
      style={{
        background:
          'conic-gradient(from 200deg, #ff8a2b, #ff5fa2, #9b7bff, #5b8cff, #4fd1c5, #ff8a2b)',
      }}
    >
      🪄
    </span>
  );
}

/**
 * "Make my own": the kid's own idea in words. For who you are and the world, Pixel draws pictures
 * of it to pick from; for the other steps, Pixel reads the words.
 */
function MakeMyOwn({
  gameId,
  step,
  named,
}: {
  gameId: string;
  step: GuidedStepId;
  named?: string | undefined;
}) {
  const drawn = step === 'hero' || step === 'place';
  return (
    <form
      action={drawn ? madeAction : guidedAction}
      className="flex items-center gap-2.5 rounded-2xl border-[1.5px] border-dashed border-sky bg-surface p-2 pr-2.5"
      data-testid="make-my-own"
    >
      {drawn ? (
        <>
          <input type="hidden" name="gameId" value={gameId} />
          <input type="hidden" name="kind" value={step === 'hero' ? 'hero' : 'world'} />
          <input type="hidden" name="op" value="words" />
        </>
      ) : (
        <Hidden gameId={gameId} action="text" step={step} />
      )}
      <Wand />
      <label htmlFor="own-words" className="sr-only">
        Make my own
      </label>
      <input
        id="own-words"
        name="text"
        required
        maxLength={120}
        autoComplete="off"
        defaultValue={named ?? ''}
        placeholder="Make my own · dream up anything!"
        className="h-11 min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-ink placeholder:font-normal placeholder:text-ink-dim focus:outline-none"
      />
      <VoiceButton inputId="own-words" gameId={gameId} />
      <button
        type="submit"
        aria-label="Make it"
        className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sky text-on-sky"
      >
        <Icon name="send" className="size-6" />
      </button>
    </form>
  );
}

/** The steps shown as clips of games being played: the kind of game and how you win. */
const CLIP_STEPS = new Set<GuidedStepId>(['kind', 'goal']);

/** One gallery card: a big picture to tap (a clip, for the kind of game and how you win). */
function Slide({
  gameId,
  step,
  card,
  on,
  many,
}: {
  gameId: string;
  step: GuidedStepId;
  card: GuidedCard;
  on: boolean;
  many: boolean;
}) {
  return (
    <li className="w-[70%] shrink-0 snap-center sm:w-56">
      <form action={guidedAction} className="h-full">
        <Hidden gameId={gameId} action="tap" step={step} />
        <input type="hidden" name="card" value={card.id} />
        <button
          type="submit"
          aria-pressed={many ? on : undefined}
          className={`relative flex h-full min-h-56 w-full flex-col items-center justify-center gap-3 rounded-[18px] border-2 p-4 text-center font-display text-lg font-bold transition active:scale-[0.98] ${
            on ? 'border-spark bg-chip' : 'border-line bg-surface hover:border-sky'
          }`}
        >
          {on && many && (
            <span
              aria-hidden="true"
              className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-full bg-spark text-on-spark"
            >
              ✓
            </span>
          )}
          {CLIP_STEPS.has(step) ? (
            // A looping clip of a game being played (`pnpm clips`).
            // eslint-disable-next-line @next/next/no-img-element -- small static clips
            <img
              src={`/clips/${card.id}.webp`}
              alt=""
              className="aspect-[9/16] w-full max-w-44 rounded-xl bg-deep object-cover"
            />
          ) : (
            <CardPicture picture={card.picture} size="big" />
          )}
          {card.label}
        </button>
      </form>
    </li>
  );
}

export function JourneyView({
  gameId,
  screen,
  error,
}: {
  gameId: string;
  screen: JourneyScreen;
  error?: string | undefined;
}) {
  const { step } = screen;
  const many = (step?.pickUpTo ?? 1) > 1;
  return (
    <KidShell>
      <TopBar
        back={screen.previous ? `/games/${gameId}?step=${screen.previous}` : '/games'}
        backLabel={screen.previous ? 'Back a step' : 'Back to games'}
        title="Pixel"
        subtitle="Game designer"
        leading={<PixelAvatar />}
        trailing={<TalkToggle />}
      />
      <AutoSpeak text={screen.say} />
      <div className="flex flex-1 flex-col gap-4 p-4 lg:px-0 lg:pt-8" data-testid="journey">
        <div className="flex items-center gap-3">
          <PixelCharacter mood={screen.mood} size={84} />
          <p className="rounded-[14px] rounded-bl-[4px] bg-surface-raised px-4 py-3 text-[17px] font-semibold lg:text-xl">
            {screen.say}
            <span className="block">
              <ReadAloud text={screen.say} />
            </span>
          </p>
        </div>
        <ErrorNote error={error} />

        {screen.open && (
          // The open question: the kid says their whole idea, and Pixel fills in what it can.
          <form action={chatAction} className="flex items-center gap-2.5" data-testid="idea">
            <input type="hidden" name="gameId" value={gameId} />
            <VoiceButton inputId="idea" gameId={gameId} />
            <label htmlFor="idea" className="sr-only">
              Your game idea
            </label>
            <input
              id="idea"
              name="message"
              required
              maxLength={500}
              autoComplete="off"
              placeholder="I'm a dragon who…"
              className="h-14 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 text-[16px] text-ink placeholder:text-ink-dim focus:border-sky"
            />
            <button
              type="submit"
              aria-label="Tell Pixel"
              className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-spark text-on-spark"
            >
              <Icon name="send" className="size-6" />
            </button>
          </form>
        )}

        {step && screen.counts && (
          <div className="flex flex-wrap gap-3" data-testid="counts">
            {screen.counts.map((count) => (
              <form key={count} action={guidedAction}>
                <Hidden gameId={gameId} action="count" />
                <input type="hidden" name="count" value={count} />
                <button
                  type="submit"
                  className="flex size-24 items-center justify-center rounded-card border-2 border-line bg-surface font-display text-4xl font-bold hover:border-sky"
                >
                  {count}
                </button>
              </form>
            ))}
          </div>
        )}

        {step && !screen.counts && (
          <>
            {/* The gallery: swipe through big pictures and tap one. */}
            <ul
              aria-label="Choices"
              className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:px-0"
            >
              {step.cards.map((card) => (
                <Slide
                  key={card.id}
                  gameId={gameId}
                  step={step.id}
                  card={card}
                  on={screen.picked.includes(card.id)}
                  many={many}
                />
              ))}
            </ul>
            {many && (
              <form action={guidedAction}>
                <Hidden gameId={gameId} action="done" />
                <button
                  type="submit"
                  className="flex min-h-target-sm items-center gap-2 rounded-xl bg-spark px-5 font-semibold text-on-spark"
                >
                  <Icon name="sparkle" className="size-5" /> That&apos;s it!
                </button>
              </form>
            )}
            {/* The look has no "Make my own": three looks are enough. */}
            {step.id !== 'style' && (
              <MakeMyOwn gameId={gameId} step={step.id} named={screen.named} />
            )}
          </>
        )}

        <Link
          href={`/games/${gameId}?chat=1`}
          className="self-start text-sm font-semibold text-sky-soft underline-offset-4 hover:underline"
        >
          Tell Pixel more
        </Link>
      </div>
    </KidShell>
  );
}
