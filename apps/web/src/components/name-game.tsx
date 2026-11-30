'use client';
/**
 * Name your game, on the build screen (TASKS.md, "While the game builds"): the kid types, says or
 * picks one of Pixel's ideas, picks the lettering, and sees the title card change as they go.
 * Once named, the card shows with a button to change it.
 */
import { useRef, useState } from 'react';
import { titleAction } from '@/app/games/actions';
import {
  TITLE_STYLE_LABELS,
  TITLE_STYLES,
  type TitleCardData,
  type TitleStyle,
} from '@/kid/title-styles';
import { PendingButton } from './pending-button';
import { TitleCard, TitleLetters } from './title-card';
import { VoiceButton } from './voice-button';

/** Matches `GAME_NAME_MAX` in `@sparkplay/pixel` (a spec title). */
const NAME_MAX = 40;

export function NameGame({
  gameId,
  card,
  error,
}: {
  gameId: string;
  card: TitleCardData;
  error?: string | undefined;
}) {
  const [editing, setEditing] = useState(card.style === null || Boolean(error));
  const [name, setName] = useState(card.name || card.ideas[0] || '');
  const [style, setStyle] = useState<TitleStyle>(card.style ?? 'bubbly');
  const box = useRef<HTMLInputElement>(null);

  if (!editing && card.style) {
    return (
      <section className="flex w-full flex-col gap-2" data-testid="name-game">
        <TitleCard name={card.name} style={card.style} art={card.art} />
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="min-h-target-sm self-center rounded-button px-4 text-sm font-semibold text-sky-soft hover:bg-chip"
        >
          Change the name
        </button>
      </section>
    );
  }

  const left = NAME_MAX - name.length;
  return (
    <section className="flex w-full flex-col gap-3" data-testid="name-game">
      <h2 className="text-center font-display text-xl font-bold">What&apos;s your game called?</h2>
      <TitleCard name={name} style={style} art={card.art} />
      <form action={titleAction} className="flex flex-col gap-3">
        <input type="hidden" name="gameId" value={gameId} />
        <input type="hidden" name="style" value={style} />
        <div className="flex items-center gap-2.5">
          <VoiceButton inputId="game-name" gameId={gameId} />
          <label htmlFor="game-name" className="sr-only">
            Your game&apos;s name
          </label>
          <input
            ref={box}
            id="game-name"
            name="name"
            required
            maxLength={NAME_MAX}
            autoComplete="off"
            defaultValue={name}
            placeholder="Type or say a name"
            onInput={(event) => setName(event.currentTarget.value)}
            className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 text-[16px] text-ink placeholder:text-ink-dim focus:border-sky"
          />
        </div>
        {left <= 10 && (
          <p role="status" className="-mt-1 text-xs font-semibold text-spark">
            {left <= 0 ? "That's as long as a name can be!" : 'Almost full!'}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-amber">
            {error}
          </p>
        )}
        {card.ideas.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-dim">
              Pixel&apos;s ideas
            </span>
            <div className="flex flex-wrap gap-2">
              {card.ideas.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  aria-pressed={idea === name}
                  onClick={() => {
                    setName(idea);
                    if (box.current) box.current.value = idea;
                  }}
                  className="min-h-target-sm rounded-button border border-line bg-surface px-3 text-sm font-semibold aria-pressed:border-sky-soft aria-pressed:bg-chip"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-dim">
            Letters
          </span>
          <div className="grid grid-cols-2 gap-2">
            {TITLE_STYLES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={s === style}
                aria-label={TITLE_STYLE_LABELS[s]}
                onClick={() => setStyle(s)}
                className="title-chip min-h-target-sm rounded-button border border-line bg-surface px-3 aria-pressed:border-sky-soft aria-pressed:bg-chip"
              >
                <TitleLetters name={TITLE_STYLE_LABELS[s]} style={s} />
              </button>
            ))}
          </div>
        </div>
        <PendingButton label="That's my title!" pendingLabel="Saving…" />
      </form>
    </section>
  );
}
