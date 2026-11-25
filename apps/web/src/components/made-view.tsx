/**
 * "Make my own" hero or world: the kid says or types their idea, waits while Pixel draws it, then
 * taps the picture they like or asks for a change. Every step is a small form, so it works without
 * scripts; the page refreshes itself while pictures are drawn.
 */
import type { WorldPicture } from '@sparkplay/pixel';
import { madeAction } from '@/app/games/actions';
import type { MadeKind } from '@/kid/made';
import { ErrorNote } from './form';
import { Icon } from './icon';
import { KidShell, PixelAvatar, TopBar } from './kid/ui';
import { AutoSpeak, TalkToggle } from './pixel-voice';
import { ReadAloud } from './read-aloud';
import { RefreshEvery } from './refresh-every';
import { VoiceButton } from './voice-button';

export type MadeScreen =
  | { kind: 'describing'; reply?: string }
  | { kind: 'drawing'; description: string }
  | {
      kind: 'pictures';
      description: string;
      pictures: WorldPicture[];
      round: number;
      maxRounds: number;
      change?: string;
    }
  | { kind: 'failed'; error: string };

function Hidden({ gameId, what, op }: { gameId: string; what: MadeKind; op: string }) {
  return (
    <>
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="kind" value={what} />
      <input type="hidden" name="op" value={op} />
    </>
  );
}

/** What Pixel says, for a hero or a world. */
const WORDS: Record<
  MadeKind,
  {
    ask: string;
    drawing: string;
    pick: string;
    placeholder: string;
    subtitle: string;
    back: string;
    picture: string;
  }
> = {
  hero: {
    ask: 'Tell me about your hero! What do they look like?',
    drawing: 'Ooh! I’m drawing your hero now…',
    pick: 'Here is your hero! Tap the one you like best, or tell me what to change.',
    placeholder: 'A mermaid with purple hair…',
    subtitle: 'Make my own hero',
    back: 'Pick a ready hero instead',
    picture: 'your hero',
  },
  world: {
    ask: 'Tell me about your world! Where does your game happen?',
    drawing: 'Ooh! I’m drawing your world now…',
    pick: 'Here is your world! Tap the one you like best, or tell me what to change.',
    placeholder: 'A candy castle on a cloud…',
    subtitle: 'Make my own world',
    back: 'Pick a ready world instead',
    picture: 'your world',
  },
};

function Pixel({ text }: { text: string }) {
  return (
    <div className="flex items-end gap-2">
      <PixelAvatar />
      <p className="rounded-[14px] rounded-bl-[4px] bg-surface-raised px-4 py-3 text-[17px] font-semibold lg:text-xl">
        {text}
        <span className="block">
          <ReadAloud text={text} />
        </span>
      </p>
    </div>
  );
}

function WordsForm({
  gameId,
  what,
  op,
  id,
  placeholder,
  label,
}: {
  gameId: string;
  what: MadeKind;
  op: string;
  id: string;
  placeholder: string;
  label: string;
}) {
  return (
    <form action={madeAction} className="flex items-center gap-2.5">
      <Hidden gameId={gameId} what={what} op={op} />
      <VoiceButton inputId={id} gameId={gameId} />
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        name="text"
        required
        maxLength={120}
        autoComplete="off"
        placeholder={placeholder}
        className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-bar px-3.5 text-[15px] text-ink placeholder:text-ink-dim focus:border-sky"
      />
      <button
        type="submit"
        aria-label={label}
        className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sky text-on-sky"
      >
        <Icon name="send" className="size-6" />
      </button>
    </form>
  );
}

export function MadeView({
  gameId,
  what,
  screen,
  error,
}: {
  gameId: string;
  what: MadeKind;
  screen: MadeScreen;
  error?: string | undefined;
}) {
  const say =
    screen.kind === 'describing'
      ? `${screen.reply ? `${screen.reply} ` : ''}${WORDS[what].ask}`
      : screen.kind === 'drawing'
        ? WORDS[what].drawing
        : screen.kind === 'pictures'
          ? WORDS[what].pick
          : 'Oops, my drawing didn’t work. Want to try again?';
  return (
    <KidShell>
      <TopBar
        back="/games"
        backLabel="Back to games"
        title="Pixel"
        subtitle={WORDS[what].subtitle}
        leading={<PixelAvatar />}
        trailing={<TalkToggle />}
      />
      <AutoSpeak text={say} />
      <div className="flex flex-1 flex-col gap-4 p-4 lg:px-0 lg:pt-8" data-testid="made">
        <Pixel text={say} />
        <ErrorNote error={error} />
        {screen.kind === 'describing' && (
          <WordsForm
            gameId={gameId}
            what={what}
            op="words"
            id="made-words"
            placeholder={WORDS[what].placeholder}
            label="Tell Pixel"
          />
        )}
        {screen.kind === 'drawing' && (
          <>
            <RefreshEvery seconds={2} />
            <p className="text-ink-muted">“{screen.description}”</p>
            <div className="grid grid-cols-3 gap-3" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="aspect-square animate-pulse rounded-card bg-surface" />
              ))}
            </div>
          </>
        )}
        {screen.kind === 'pictures' && (
          <>
            <p className="text-sm text-ink-muted">
              Pictures {screen.round} of {screen.maxRounds}
              {screen.change && <> · You asked: “{screen.change}”</>}
            </p>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Pictures">
              {screen.pictures.map((p, i) => (
                <li key={p.id}>
                  <form action={madeAction}>
                    <Hidden gameId={gameId} what={what} op="choose" />
                    <input type="hidden" name="picture" value={p.id} />
                    <button
                      type="submit"
                      className="block w-full overflow-hidden rounded-card border-2 border-line bg-surface hover:border-sky focus:border-sky"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- drawn pictures */}
                      <img
                        src={p.url}
                        alt={`Picture ${i + 1} of ${WORDS[what].picture}`}
                        className={`w-full ${what === 'hero' ? 'aspect-square object-contain' : 'aspect-[3/2] object-cover'}`}
                      />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
            {screen.round < screen.maxRounds && (
              <WordsForm
                gameId={gameId}
                what={what}
                op="change"
                id="made-change"
                placeholder="What should I change?"
                label="Change it"
              />
            )}
          </>
        )}
        {screen.kind === 'failed' && (
          <form action={madeAction}>
            <Hidden gameId={gameId} what={what} op="start" />
            <button
              type="submit"
              className="flex min-h-target-sm items-center gap-2 rounded-xl bg-spark px-5 font-semibold text-on-spark"
            >
              Try again
            </button>
          </form>
        )}
        <form action={madeAction}>
          <Hidden gameId={gameId} what={what} op="cancel" />
          <button
            type="submit"
            className="font-semibold text-sky-soft underline-offset-4 hover:underline"
          >
            {WORDS[what].back}
          </button>
        </form>
      </div>
    </KidShell>
  );
}
