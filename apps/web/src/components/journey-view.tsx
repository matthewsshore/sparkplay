'use client';
/**
 * Making a game by talking (the talk-first journey, 2026-11-25): Pixel asks "Tell me a little bit
 * about the game you want to play!", then shows a gallery for the next thing it still needs
 * (`nextJourneyStep`), with a "Make my own" bar under it for the kid's own idea. The same at
 * every age.
 *
 * Taps answer at once (TASKS.md, Speed): a tapped card, how many, or "That's it" works out the
 * next step here in the browser with the same plain code the server runs
 * (`kid/journey-screen.ts`), and the server saves it in the background (`journeyTapAction`); the
 * page reloads from the server once every tap is saved. When the next screen needs the server
 * (the plan is ready, or Pixel draws a hero or world the kid named), the tapped card shows that
 * Pixel is thinking until it comes. A double tap picks a card once and never lands on the next
 * step's cards. Words (the open question, "Make my own") are forms sent to Pixel, with a busy
 * send button.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { KID_WORDS_MAX, type GuidedCard, type GuidedStepId } from '@sparkplay/pixel/journey';
import { chatAction, guidedAction, journeyTapAction, madeAction } from '@/app/games/actions';
import {
  afterTap,
  journeyScreen,
  needsServer,
  nextGalleries,
  type JourneyState,
  type JourneyTap,
} from '@/kid/journey-screen';
import { tapName } from '@/perf/tap';
import { CardPicture, pictureSrc } from './card-picture';
import { ErrorNote } from './form';
import { Icon } from './icon';
import { KidShell, PixelAvatar, TopBar } from './kid/ui';
import { PixelCharacter } from './pixel-character';
import { AutoSpeak, TalkToggle } from './pixel-voice';
import { ReadAloud } from './read-aloud';
import { tapAnswered, tapStarted } from './speed-meter';
import { VoiceButton } from './voice-button';
import { WordsBox } from './words-box';

/** A second tap on the same card this soon is a double tap: the card stays picked. */
export const DOUBLE_TAP_MS = 600;
/**
 * After a tap moved to the next step, taps this soon are the rest of a double tap landing on the
 * new step's cards, not a choice.
 */
export const SETTLE_MS = 400;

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
      className="flex items-end gap-2.5 rounded-2xl border-[1.5px] border-dashed border-sky bg-surface p-2 pr-2.5"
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
      <WordsBox
        id="own-words"
        max={KID_WORDS_MAX}
        defaultValue={named ?? ''}
        placeholder="Make my own · dream up anything!"
        className="font-semibold placeholder:font-normal"
      />
      <VoiceButton inputId="own-words" gameId={gameId} />
      <SendButton
        label="Make it"
        className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sky text-on-sky"
      />
    </form>
  );
}

/** A send button that shows Pixel got the words while they're sent. */
function SendButton({ label, className }: { label: string; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-label={label}
      disabled={pending}
      aria-busy={pending}
      className={`${className} transition active:scale-95 disabled:opacity-70`}
    >
      {pending ? (
        <span
          aria-hidden="true"
          className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        <Icon name="send" className="size-6" />
      )}
    </button>
  );
}

/** The dots on a card while Pixel works out what comes next on the server. */
function Thinking() {
  return (
    <span
      aria-hidden="true"
      data-testid="thinking"
      className="absolute inset-0 flex items-center justify-center gap-1.5 rounded-[16px] bg-surface/60"
    >
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="size-3 animate-bounce rounded-full bg-spark"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

/** The steps shown as clips of games being played: the kind of game and how you win. */
const CLIP_STEPS = new Set<GuidedStepId>(['kind', 'goal']);

/** The file a gallery card shows: a clip, a picture, or none (an emoji). */
function slideSrc(step: GuidedStepId, card: GuidedCard): string | undefined {
  return CLIP_STEPS.has(step) ? `/clips/${card.id}.webp` : pictureSrc(card.picture);
}

/** Pictures and clips already asked for on this page (each fetched once). */
const fetched = new Set<string>();

/**
 * Fetches the pictures and clips of the galleries the next tap can show, once the page is idle,
 * so the next step appears with its pictures instead of filling them in over a slow connection.
 */
function useNextPictures(state: JourneyState, asked: string | undefined) {
  useEffect(() => {
    const files = nextGalleries(state, asked)
      .flatMap(({ step, cards }) => cards.map((card) => slideSrc(step, card)))
      .filter((src): src is string => !!src && !fetched.has(src));
    if (files.length === 0) return;
    const fetchAll = () => {
      for (const src of files) {
        if (fetched.has(src)) continue;
        fetched.add(src);
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
      }
    };
    // Safari has no requestIdleCallback.
    const idle = (window as Partial<Window>).requestIdleCallback?.bind(window);
    if (idle) {
      const id = idle(fetchAll, { timeout: 1000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(fetchAll, 200);
    return () => clearTimeout(timer);
  }, [state, asked]);
}

/** One gallery card: a big picture to tap (a clip, for the kind of game and how you win). */
function Slide({
  step,
  card,
  on,
  many,
  thinking,
  onTap,
}: {
  step: GuidedStepId;
  card: GuidedCard;
  on: boolean;
  many: boolean;
  thinking: boolean;
  onTap: (at: number) => void;
}) {
  return (
    <li className="w-[70%] shrink-0 snap-center sm:w-56">
      <button
        type="button"
        onClick={(e) => onTap(e.timeStamp)}
        aria-pressed={many ? on : undefined}
        aria-busy={thinking || undefined}
        data-card={card.id}
        className={`relative flex h-full min-h-56 w-full touch-manipulation flex-col items-center justify-center gap-3 rounded-[18px] border-2 p-4 text-center font-display text-lg font-bold transition duration-75 active:scale-[0.96] active:border-spark ${
          on || thinking ? 'border-spark bg-chip' : 'border-line bg-surface hover:border-sky'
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
            src={slideSrc(step, card)}
            alt=""
            className="aspect-[9/16] w-full max-w-44 rounded-xl bg-deep object-cover"
          />
        ) : (
          <CardPicture picture={card.picture} size="big" />
        )}
        {card.label}
        {thinking && <Thinking />}
      </button>
    </li>
  );
}

/** What a tap is called in the speed report (the same names a form tap gets). */
function tapWhat(tap: JourneyTap): string {
  const fields = [
    { name: 'action', value: tap.kind, type: 'hidden' },
    ...(tap.kind === 'tap'
      ? [
          { name: 'step', value: tap.step, type: 'hidden' },
          { name: 'card', value: tap.card, type: 'hidden' },
        ]
      : []),
    ...(tap.kind === 'count' ? [{ name: 'count', value: String(tap.count), type: 'hidden' }] : []),
  ];
  return tapName(fields);
}

const keyOf = (tap: JourneyTap) =>
  tap.kind === 'tap'
    ? `${tap.step}:${tap.card}`
    : tap.kind === 'count'
      ? `count:${tap.count}`
      : 'done';

export function JourneyView({
  gameId,
  state: saved,
  asked: savedAsked,
  error: savedError,
}: {
  gameId: string;
  /** The journey as the server has it saved. */
  state: JourneyState;
  /** The step asked for with `?step=` (going back). */
  asked?: string;
  error?: string | undefined;
}) {
  const router = useRouter();
  const [here, setHere] = useState<{ state: JourneyState; asked?: string }>({
    state: saved,
    ...(savedAsked && { asked: savedAsked }),
  });
  // The tap waiting for the server to show what comes next (the card shows Pixel thinking).
  const [waiting, setWaiting] = useState<string | undefined>();
  const [error, setError] = useState(savedError);
  const saving = useRef(0);
  const last = useRef<{ key: string; at: number } | undefined>(undefined);
  const answered = useRef(false);
  // Just moved to a new step: the rest of a double tap mustn't pick on it.
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (!settling) return;
    const timer = window.setTimeout(() => setSettling(false), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [settling]);

  // The server's journey replaces this one once every tap is saved (it may have moved on: the
  // plan is ready, or Pixel is drawing).
  useEffect(() => {
    if (saving.current > 0) return;
    setHere({ state: saved, ...(savedAsked && { asked: savedAsked }) });
    setWaiting(undefined);
    setError(savedError);
  }, [saved, savedAsked, savedError]);

  // A tap answered here: counted for the speed report once the new step is painted.
  useEffect(() => {
    if (!answered.current) return;
    answered.current = false;
    tapAnswered();
  }, [here]);

  const screen = journeyScreen(here.state, here.asked);
  useNextPictures(here.state, here.asked);

  /** A tap, at the click's time (`event.timeStamp`, the same clock as `performance.now`). */
  function tap(t: JourneyTap, now: number) {
    if (waiting || settling) return;
    const key = keyOf(t);
    if (last.current?.key === key && now - last.current.at < DOUBLE_TAP_MS) return;
    // The card says which way it goes, so the same tap sent twice can't undo itself.
    const sent: JourneyTap =
      t.kind === 'tap' ? { ...t, on: !(screen?.picked.includes(t.card) ?? false) } : t;
    const result = afterTap(here.state, sent);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setError(undefined);
    tapStarted(tapWhat(sent), now);
    const next = journeyScreen(result.state);
    last.current = { key, at: now };
    if (needsServer(next)) setWaiting(key);
    else {
      answered.current = true;
      setHere({ state: result.state });
      if (next?.step?.id !== screen?.step?.id || next?.counts !== screen?.counts) setSettling(true);
    }
    void save(sent);
  }

  async function save(t: JourneyTap) {
    const form = new FormData();
    form.set('gameId', gameId);
    form.set('action', t.kind);
    if (t.kind === 'tap') {
      form.set('step', t.step);
      form.set('card', t.card);
      if (t.on !== undefined) form.set('on', t.on ? '1' : '0');
    }
    if (t.kind === 'count') form.set('count', String(t.count));
    saving.current += 1;
    let failed: string | undefined;
    try {
      failed = (await journeyTapAction(form)).error;
    } catch {
      failed = "Let's try that again!";
    }
    saving.current -= 1;
    if (failed) setError(failed);
    // Every tap saved (or one failed): show the journey as the server has it.
    if (saving.current === 0 || failed) {
      if (savedAsked) router.replace(`/games/${gameId}`);
      else router.refresh();
    }
  }

  if (!screen) return null;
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
      <div
        className="flex flex-1 flex-col gap-4 p-4 lg:px-0 lg:pt-8"
        data-testid="journey"
        data-step={screen.open ? 'open' : screen.counts ? 'count' : step?.id}
        data-settling={settling || undefined}
      >
        <div className="flex items-center gap-3">
          <PixelCharacter mood={waiting ? 'thinking' : screen.mood} size={84} />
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
            <SendButton
              label="Tell Pixel"
              className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-spark text-on-spark"
            />
          </form>
        )}

        {step && screen.counts && (
          <div className="flex flex-wrap gap-3" data-testid="counts">
            {screen.counts.map((count) => (
              <button
                key={count}
                type="button"
                onClick={(e) => tap({ kind: 'count', count }, e.timeStamp)}
                aria-busy={waiting === `count:${count}` || undefined}
                className="relative flex size-24 touch-manipulation items-center justify-center rounded-card border-2 border-line bg-surface font-display text-4xl font-bold transition duration-75 hover:border-sky active:scale-95 active:border-spark"
              >
                {count}
                {waiting === `count:${count}` && <Thinking />}
              </button>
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
                  step={step.id}
                  card={card}
                  on={screen.picked.includes(card.id)}
                  many={many}
                  thinking={waiting === `${step.id}:${card.id}`}
                  onTap={(at) => tap({ kind: 'tap', step: step.id, card: card.id }, at)}
                />
              ))}
            </ul>
            {many && (
              <button
                type="button"
                onClick={(e) => tap({ kind: 'done' }, e.timeStamp)}
                aria-busy={waiting === 'done' || undefined}
                className="relative flex min-h-target-sm touch-manipulation items-center gap-2 rounded-xl bg-spark px-5 font-semibold text-on-spark transition duration-75 active:scale-95"
              >
                <Icon name="sparkle" className="size-5" /> That&apos;s it!
                {waiting === 'done' && <Thinking />}
              </button>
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
