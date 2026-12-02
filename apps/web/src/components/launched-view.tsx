/**
 * A launched game, as docs/design screens 6 and 7:
 *
 * - `LaunchedView` (6): the game's home: play it, tweak it (suggestions, edits left, what's
 *   locked since launch), undo the last change, see every version.
 * - `TweakView` (7): the change chat: Pixel's answer, the change waiting for a yes, build
 *   progress, or the offer to start a new game that brings the hero and world along.
 */
import Link from 'next/link';
import {
  answerEditAction,
  editChatAction,
  newGameFromIdeaAction,
  restoreAction,
} from '@/app/play/actions';
import { BuildProgress } from './build-progress';
import { ErrorNote } from './form';
import { GameThumb, type ThumbInfo } from './game-thumb';
import { Icon } from './icon';
import { KidButton } from './kid-button';
import { FinePrint, KidShell, PixelAvatar, TopBar } from './kid/ui';
import { ReadAloud } from './read-aloud';
import { ScrollToLatest } from './scroll-to-latest';
import { AutoSpeak, TalkToggle } from './pixel-voice';
import { VoiceButton } from './voice-button';

export interface VersionRow {
  id: string;
  number: number;
  label: string;
}

export interface LaunchedViewProps {
  game: { id: string; title: string };
  thumb: ThumbInfo;
  launchedOn: string;
  versions: VersionRow[];
  editsLeft: number;
  editsLimit: number;
  /** "the dragon, tap to fly, and collect 50 stars" */
  locked: string;
  suggestions: string[];
  /**
   * What Pixel tells the kid about this version: what it made simpler so the game works (a
   * rescued launch), or that it finished the full game in the background.
   */
  pixelNote?: string;
  error?: string;
}

export function LaunchedView(props: LaunchedViewProps) {
  const { game, versions } = props;
  const [current, previous] = versions;
  return (
    <KidShell nav="games">
      {/* On computers: the game and Play on the left, changes and versions on the right. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start lg:gap-10 lg:pb-10 lg:pt-10">
        <div className="lg:sticky lg:top-10">
          <div className="relative">
            <GameThumb
              info={props.thumb}
              className="h-[210px] rounded-none lg:h-[340px] lg:rounded-card"
            />
            <Link
              href="/games"
              aria-label="Back to games"
              className="absolute left-3 top-4 flex size-11 items-center justify-center rounded-xl bg-deep/80 text-ink"
            >
              <Icon name="back" className="size-6" />
            </Link>
          </div>
          <div className="flex flex-col gap-4 px-4 pt-5 lg:px-0 lg:pt-6">
            <div>
              <h1 className="font-display text-[26px] font-bold lg:text-[38px]">{game.title}</h1>
              <p className="mt-1 text-[13px] text-ink-muted">
                Launched {props.launchedOn} · Version {current?.number ?? 1}
              </p>
            </div>
            {props.pixelNote && (
              <div className="flex items-end gap-2" data-testid="pixel-note">
                <PixelAvatar />
                <p className="rounded-[14px] rounded-bl-[4px] bg-surface-raised px-3.5 py-2.5 text-[15px]">
                  {props.pixelNote}
                  <span className="block">
                    <ReadAloud text={props.pixelNote} />
                  </span>
                </p>
              </div>
            )}
            <ErrorNote error={props.error} />
            <KidButton href={`/play/${game.id}/game`} icon="play" label="Play" size="large" wide />
          </div>
        </div>
        <div className="flex flex-col gap-4 px-4 pb-6 pt-4 lg:px-0 lg:pt-0">
          <section
            className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
            data-testid="tweak-card"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-bold">Tweak your game</h2>
              <span className="text-xs font-semibold text-sky-soft">
                {props.editsLeft} of {props.editsLimit} edits left
              </span>
            </div>
            {props.editsLeft > 0 ? (
              <>
                <form action={editChatAction} className="relative flex gap-2">
                  <input type="hidden" name="gameId" value={game.id} />
                  <VoiceButton inputId="change" gameId={game.id} />
                  <label htmlFor="change" className="sr-only">
                    What should Pixel change?
                  </label>
                  <input
                    id="change"
                    name="message"
                    required
                    maxLength={500}
                    autoComplete="off"
                    placeholder="What should Pixel change?"
                    className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-night px-3.5 text-[15px] text-ink placeholder:text-ink-dim focus:border-sky"
                  />
                  <button
                    type="submit"
                    aria-label="Ask Pixel"
                    className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-spark text-on-spark"
                  >
                    <Icon name="send" className="size-6" />
                  </button>
                </form>
                <div className="flex flex-wrap gap-2" data-testid="suggestions">
                  {props.suggestions.map((s) => (
                    <form key={s} action={editChatAction}>
                      <input type="hidden" name="gameId" value={game.id} />
                      <input type="hidden" name="message" value={s} />
                      <button
                        type="submit"
                        className="flex min-h-target-sm items-center rounded-xl bg-chip px-3 text-sm font-medium text-chip-ink hover:brightness-110"
                      >
                        {s}
                      </button>
                    </form>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-muted">
                You&apos;ve used every change for this game. Start a new one to keep creating!
              </p>
            )}
            <p className="flex items-start gap-2 border-t border-line pt-3 text-[13px] text-ink-muted">
              <Icon name="lock" className="mt-0.5 size-4 shrink-0" />
              Locked at launch: {props.locked}.
            </p>
          </section>

          {current && (
            <div
              className="flex items-center justify-between gap-3 px-1"
              data-testid="current-version"
            >
              <span className="text-[15px]">
                Version {current.number} · {current.label}
              </span>
              {previous && (
                <form action={restoreAction}>
                  <input type="hidden" name="gameId" value={game.id} />
                  <input type="hidden" name="versionId" value={previous.id} />
                  <KidButton
                    type="submit"
                    icon="undo"
                    label="Undo"
                    variant="outline"
                    size="small"
                  />
                </form>
              )}
            </div>
          )}

          {versions.length > 1 && (
            <details
              className="rounded-card border border-line bg-surface p-4"
              data-testid="versions"
            >
              <summary className="cursor-pointer font-semibold">All versions</summary>
              <ol className="mt-3 flex flex-col gap-2">
                {versions.map((v, i) => (
                  <li
                    key={v.id}
                    className="flex min-h-target-sm items-center justify-between gap-3"
                  >
                    <span className="text-sm">
                      <strong>Version {v.number}</strong> · {v.label}
                    </span>
                    {i === 0 ? (
                      <span className="rounded-md bg-mint-bg px-2 py-0.5 text-[11px] font-semibold uppercase text-mint">
                        Playing
                      </span>
                    ) : (
                      <form action={restoreAction}>
                        <input type="hidden" name="gameId" value={game.id} />
                        <input type="hidden" name="versionId" value={v.id} />
                        <button
                          type="submit"
                          className="min-h-target-sm rounded-xl px-3 text-sm font-semibold text-sky-soft hover:bg-chip"
                        >
                          Go back to this one
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ol>
            </details>
          )}
        </div>
      </div>
    </KidShell>
  );
}

export interface TweakViewProps {
  game: { id: string; title: string };
  editsLeft: number;
  editsLimit: number;
  launchesLeft: number;
  messages: { from: 'kid' | 'pixel'; text: string }[];
  pending?: { category: 'minor' | 'extension'; summary: string };
  /** The idea Pixel steered to a new game, and what it brings along. */
  newGame?: { idea: string; carry: { label: string; color: string }[] };
  activeBuild?: { id: string; kind: string };
  failedEdit?: boolean;
  /** The last edit build passed (show "Play the new version"). */
  justBuilt?: boolean;
  error?: string;
}

const CATEGORY = {
  minor: { label: 'Small change', className: 'bg-mint-bg text-mint' },
  extension: { label: 'New stuff', className: 'bg-chip text-chip-ink' },
} as const;

export function TweakView(props: TweakViewProps) {
  const { game, messages, pending, newGame, activeBuild } = props;
  return (
    <KidShell width="narrow">
      <TopBar
        back={`/play/${game.id}`}
        backLabel="Back to the game"
        title={`Tweaking ${game.title}`}
        subtitle={`${props.editsLeft} of ${props.editsLimit} edits left`}
        trailing={<TalkToggle />}
      />
      <AutoSpeak text={messages.at(-1)?.from === 'pixel' ? messages.at(-1)!.text : ''} />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <ErrorNote error={props.error} />
        <ScrollToLatest count={messages.length} />
        <ol className="flex flex-col gap-2.5" aria-label="Chat with Pixel about changes">
          {messages.map((m, i) => (
            <li
              key={i}
              id={i === messages.length - 1 ? 'latest' : undefined}
              className={`flex max-w-[85%] items-end gap-2 ${m.from === 'pixel' ? 'self-start' : 'self-end'}`}
            >
              {m.from === 'pixel' && <PixelAvatar size="sm" />}
              <span
                className={`px-3.5 py-2.5 text-[15px] leading-relaxed lg:text-[17px] ${
                  m.from === 'pixel'
                    ? 'rounded-[14px] rounded-bl-[4px] bg-surface-raised'
                    : 'rounded-[14px] rounded-br-[4px] bg-sky text-on-sky'
                }`}
              >
                <span className="sr-only">{m.from === 'pixel' ? 'Pixel: ' : 'You: '}</span>
                {m.text}
                {m.from === 'pixel' && (
                  <span className="block">
                    <ReadAloud text={m.text} />
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>

        {activeBuild && (
          <div className="mt-2">
            <BuildProgress buildId={activeBuild.id} kind={activeBuild.kind} compact />
          </div>
        )}
        {!activeBuild && props.failedEdit && (
          <p role="alert" className="rounded-card bg-coral/15 px-4 py-3 text-[15px]">
            The builders couldn&apos;t make that change work. Your game is still the same. Try
            asking a different way!
          </p>
        )}
        {!activeBuild && props.justBuilt && (
          <div
            className="flex flex-col gap-2 rounded-card border border-mint bg-mint-bg p-4"
            data-testid="change-done"
          >
            <p className="font-semibold text-mint">Your change is ready!</p>
            <KidButton
              href={`/play/${game.id}/game`}
              icon="play"
              label="Play the new version"
              wide
            />
          </div>
        )}

        {pending && !activeBuild && (
          <div
            className="flex flex-col gap-3 rounded-card border-2 border-spark bg-surface p-4"
            data-testid="pending-edit"
          >
            <span
              className={`self-start rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${CATEGORY[pending.category].className}`}
            >
              {CATEGORY[pending.category].label}
            </span>
            <p className="text-[15px]">{pending.summary}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <form action={answerEditAction}>
                <input type="hidden" name="gameId" value={game.id} />
                <input type="hidden" name="answer" value="yes" />
                <KidButton type="submit" icon="check" label="Yes, do it!" wide />
              </form>
              <form action={answerEditAction}>
                <input type="hidden" name="gameId" value={game.id} />
                <input type="hidden" name="answer" value="no" />
                <KidButton type="submit" label="No thanks" variant="outline" wide />
              </form>
            </div>
          </div>
        )}

        {newGame && !activeBuild && (
          <section
            className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
            data-testid="new-game-offer"
          >
            <h2 className="font-display text-xl font-bold">New game with your hero</h2>
            {newGame.carry.length > 0 && (
              <>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  Bring these with you
                </p>
                <ul className="grid grid-cols-3 gap-2">
                  {newGame.carry.map((c) => (
                    <li
                      key={c.label}
                      className="flex flex-col items-center gap-2 rounded-xl bg-surface-raised p-3 text-center text-[13px] font-semibold"
                    >
                      <span
                        aria-hidden="true"
                        className="size-8 rounded-full"
                        style={{ background: c.color }}
                      />
                      {c.label}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="text-[13px] text-ink-muted">{game.title} stays exactly as it is.</p>
            <form action={newGameFromIdeaAction}>
              <input type="hidden" name="gameId" value={game.id} />
              <input type="hidden" name="idea" value={newGame.idea} />
              <KidButton
                type="submit"
                icon="sparkle"
                label="Start the new game"
                size="large"
                wide
              />
            </form>
            <KidButton
              href={`/play/${game.id}`}
              label="Keep tweaking this one"
              variant="outline"
              wide
            />
            <FinePrint>
              A new game uses 1 of your {props.launchesLeft} launches when you launch it.
            </FinePrint>
          </section>
        )}
      </div>

      {!activeBuild && !newGame && props.editsLeft > 0 && (
        <form
          action={editChatAction}
          className="sticky bottom-0 flex items-center gap-2.5 border-t border-line bg-bar px-4 pb-6 pt-3"
        >
          <input type="hidden" name="gameId" value={game.id} />
          <VoiceButton inputId="change" gameId={game.id} />
          <label htmlFor="change" className="sr-only">
            What should Pixel change?
          </label>
          <input
            id="change"
            name="message"
            required
            maxLength={500}
            autoComplete="off"
            placeholder="What should Pixel change?"
            className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink-dim focus:border-sky"
          />
          <button
            type="submit"
            aria-label="Ask Pixel"
            className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sky text-on-sky"
          >
            <Icon name="send" className="size-6" />
          </button>
        </form>
      )}
    </KidShell>
  );
}
