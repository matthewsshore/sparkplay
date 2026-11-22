/**
 * Making a game with picture cards (Pixel's guided steps): one question at a time, read aloud,
 * with big picture cards to tap, "Surprise me", and "Something else" in the kid's own words.
 * Every tap is a small form, so it works without scripts and the plan is saved on each step.
 */
import Link from 'next/link';
import type { GuidedCard, GuidedStepId, GuidedStepView } from '@sparkplay/pixel';
import { guidedAction } from '@/app/games/actions';
import { ErrorNote } from './form';
import { Icon } from './icon';
import { KidShell, PixelAvatar, TopBar } from './kid/ui';
import { AutoSpeak, TalkToggle } from './pixel-voice';
import { ReadAloud } from './read-aloud';
import { VoiceButton } from './voice-button';

export interface GuidedScreen {
  step: GuidedStepView;
  /** Where this step is, for "Step 2 of 4". */
  index: number;
  total: number;
  /** The step before, to go back to. */
  previous?: GuidedStepId;
  /** Cards already picked on this step. */
  picked: string[];
  /** A collect goal is picked: ask how many. */
  askCount?: { thing: string };
  /** What Pixel said to the kid's own words. */
  reply?: string;
}

/** Big emoji for cards without a model picture. */
const EMOJI: Record<string, string> = {
  'icon:jump': '🦘',
  'icon:run': '🏃',
  'icon:fly': '🕊️',
  'icon:explore': '🧭',
  'icon:tap': '👆',
  'icon:none': '🌈',
  'icon:speed': '⚡',
  'icon:spring': '🌀',
  'icon:survive': '⏱️',
  'icon:collect-star': '⭐',
  'icon:collect-coin': '🪙',
  'icon:collect-gem': '💎',
  'icon:collect-mushroom': '🍄',
  'icon:collect-melon': '🍉',
  'icon:collect-key': '🗝️',
  'icon:collect-treasure-chest': '🧰',
  'icon:collect-carrot': '🥕',
  'icon:collect-crystal': '🔮',
  'icon:collect-supply-pod': '📦',
  'icon:camera-behind': '🎥',
  'icon:camera-side': '↔️',
  'icon:camera-above': '🗺️',
  'place:forest': '🌲',
  'place:jungle': '🌴',
  'place:castle': '🏰',
  'place:snow': '❄️',
  'place:beach': '🏖️',
  'place:meadow': '🌼',
  'place:space': '🪐',
  'place:sky': '☁️',
  'place:space-station': '🛰️',
};

/** The picture on a card: a rendered model (`pnpm cards`) or a big emoji. */
export function CardPicture({ picture }: { picture: string }) {
  if (picture.startsWith('model:')) {
    const file = picture.slice('model:'.length).replace('/', '--');
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small static pictures
      <img src={`/cards/${file}.png`} alt="" className="size-20 object-contain lg:size-24" />
    );
  }
  return (
    <span aria-hidden="true" className="text-[56px] leading-none lg:text-[64px]">
      {EMOJI[picture] ?? '✨'}
    </span>
  );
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

export function GuidedView({
  gameId,
  screen,
  error,
}: {
  gameId: string;
  screen: GuidedScreen;
  error?: string | undefined;
}) {
  const { step } = screen;
  const many = step.pickUpTo > 1;
  const question = screen.askCount ? `How many ${screen.askCount.thing}?` : step.question;
  const speech = screen.reply ? `${screen.reply} ${question}` : question;
  return (
    <KidShell>
      <TopBar
        back={screen.previous ? `/games/${gameId}?step=${screen.previous}` : '/games'}
        backLabel={screen.previous ? 'Back a step' : 'Back to games'}
        title="Pixel"
        subtitle={`Step ${screen.index + 1} of ${screen.total}`}
        leading={<PixelAvatar />}
        trailing={<TalkToggle />}
      />
      <AutoSpeak text={speech} />
      <div className="flex flex-1 flex-col gap-4 p-4 lg:px-0 lg:pt-8" data-testid="guided">
        <ol aria-label="Steps" className="flex gap-1.5">
          {Array.from({ length: screen.total }, (_, i) => (
            <li
              key={i}
              className={`h-2 flex-1 rounded-full ${i <= screen.index ? 'bg-sky' : 'bg-line'}`}
            />
          ))}
        </ol>
        <div className="flex items-end gap-2">
          <PixelAvatar />
          <p className="rounded-[14px] rounded-bl-[4px] bg-surface-raised px-4 py-3 text-[17px] font-semibold lg:text-xl">
            {screen.reply && (
              <span className="block text-[15px] font-normal text-ink-muted">{screen.reply}</span>
            )}
            {question}
            <span className="block">
              <ReadAloud text={speech} />
            </span>
          </p>
        </div>
        <ErrorNote error={error} />

        {screen.askCount ? (
          <div className="flex flex-wrap gap-3" data-testid="counts">
            {(step.counts ?? []).map((count) => (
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
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Cards">
            {step.cards.map((card: GuidedCard) => {
              const on = screen.picked.includes(card.id);
              return (
                <li key={card.id}>
                  <form action={guidedAction}>
                    <Hidden gameId={gameId} action="tap" step={step.id} />
                    <input type="hidden" name="card" value={card.id} />
                    <button
                      type="submit"
                      aria-pressed={many ? on : undefined}
                      className={`flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-card border-2 p-3 text-center text-[15px] font-semibold transition active:scale-[0.98] ${
                        on ? 'border-sky bg-chip' : 'border-line bg-surface hover:border-sky'
                      }`}
                    >
                      <CardPicture picture={card.picture} />
                      {card.label}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap gap-2.5">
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
          {!screen.askCount && (
            <form action={guidedAction}>
              <Hidden gameId={gameId} action="surprise" step={step.id} />
              <button
                type="submit"
                className="flex min-h-target-sm items-center gap-2 rounded-xl border-[1.5px] border-sky px-4 font-semibold text-sky-soft hover:bg-chip"
              >
                🎲 Surprise me
              </button>
            </form>
          )}
        </div>

        {!screen.askCount && (
          <details className="rounded-card border border-line bg-surface p-3">
            <summary className="cursor-pointer font-semibold">Something else?</summary>
            <form action={guidedAction} className="mt-3 flex items-center gap-2.5">
              <Hidden gameId={gameId} action="text" step={step.id} />
              <VoiceButton inputId="guided-text" gameId={gameId} />
              <label htmlFor="guided-text" className="sr-only">
                Your idea
              </label>
              <input
                id="guided-text"
                name="text"
                required
                maxLength={120}
                autoComplete="off"
                placeholder="Say or type your idea…"
                className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-bar px-3.5 text-[15px] text-ink placeholder:text-ink-dim focus:border-sky"
              />
              <button
                type="submit"
                aria-label="Send"
                className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sky text-on-sky"
              >
                <Icon name="send" className="size-6" />
              </button>
            </form>
          </details>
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
