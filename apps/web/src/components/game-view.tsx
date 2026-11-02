import { chatAction, launchAction, sneakPeekAction } from '@/app/games/actions';
import { BuildProgress } from './build-progress';
import { ErrorNote } from './form';
import { GameFrame } from './game-frame';
import { Icon } from './icon';
import { KidButton } from './kid-button';
import { ScrollToLatest } from './scroll-to-latest';

export interface GameViewProps {
  game: { id: string; title: string; status: 'draft' | 'sneak-peek' | 'launched' | 'archived' };
  messages: { from: 'kid' | 'pixel'; text: string }[];
  ready: boolean;
  assumptions: string[];
  /** A queued or running build. */
  activeBuild?: { id: string; kind: string };
  /** The latest build, when it failed. */
  failedBuild?: { kind: string };
  sneakPeekKey?: string;
  /** The launch is waiting for a grown-up's OK. */
  launchWaiting?: boolean;
  error?: string;
}

/**
 * The game screen before launch: chat with Pixel, the "I have what I need" moment, build
 * progress, then the sneak peek with a launch button.
 */
export function GameView(props: GameViewProps) {
  const { game, messages, ready, activeBuild, failedBuild, sneakPeekKey } = props;
  const building = Boolean(activeBuild);
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center gap-4">
        <KidButton href="/games" icon="back" label="My games" variant="quiet" />
        <h1 className="font-display text-3xl font-bold">{game.title}</h1>
      </div>
      <ErrorNote error={props.error} />

      {game.status === 'launched' ? (
        <section className="flex flex-col gap-4 rounded-card bg-surface p-6">
          <p className="font-display text-2xl font-semibold">Your game is live!</p>
          <div>
            <KidButton href={`/play/${game.id}`} icon="play" label="Play it" size="large" />
          </div>
        </section>
      ) : null}

      {activeBuild && <BuildProgress buildId={activeBuild.id} kind={activeBuild.kind} />}

      {!building && failedBuild && (
        <section className="rounded-card bg-coral/15 p-6 text-ink" data-testid="build-failed">
          <p className="font-display text-xl font-semibold">
            Oops! The builders got stuck on your{' '}
            {failedBuild.kind === 'launch' ? 'game' : 'sneak peek'}.
          </p>
          <p className="text-ink-muted">You can try again, or tell Pixel to change something.</p>
        </section>
      )}

      {!building && sneakPeekKey && game.status === 'sneak-peek' && (
        <section className="flex flex-col gap-4" data-testid="sneak-peek">
          <h2 className="font-display text-2xl font-semibold">Your sneak peek</h2>
          <GameFrame bundleKey={sneakPeekKey} title={`${game.title} sneak peek`} />
          <p className="text-ink-muted">
            Try it! Want to change something? Tell Pixel below. Happy with it? Launch it!
          </p>
          <div className="flex flex-wrap gap-4">
            {props.launchWaiting ? (
              <p
                className="rounded-button bg-surface-raised px-5 py-3 font-semibold"
                data-testid="launch-waiting"
              >
                Waiting for a grown-up to say OK!
              </p>
            ) : (
              <form action={launchAction}>
                <input type="hidden" name="gameId" value={game.id} />
                <KidButton type="submit" icon="sparkle" label="Launch my game!" size="large" />
              </form>
            )}
            <form action={sneakPeekAction}>
              <input type="hidden" name="gameId" value={game.id} />
              <KidButton type="submit" icon="play" label="New sneak peek" variant="quiet" />
            </form>
          </div>
        </section>
      )}

      {game.status !== 'launched' && (
        <>
          <ScrollToLatest count={messages.length} />
          <ol className="flex flex-col gap-3" aria-label="Chat with Pixel">
            {messages.map((m, i) => (
              <li
                key={i}
                id={i === messages.length - 1 ? 'latest' : undefined}
                className={`flex max-w-[85%] gap-3 rounded-card px-5 py-3 text-lg ${
                  m.from === 'pixel' ? 'self-start bg-surface' : 'self-end bg-sky text-on-sky'
                }`}
              >
                {m.from === 'pixel' && (
                  <Icon name="sparkle" className="mt-1 size-6 shrink-0 text-spark" />
                )}
                <span>
                  <span className="sr-only">{m.from === 'pixel' ? 'Pixel: ' : 'You: '}</span>
                  {m.text}
                </span>
              </li>
            ))}
          </ol>

          {ready && !building && game.status === 'draft' && (
            <section
              className="flex flex-col gap-4 rounded-card border-4 border-spark bg-surface p-6"
              data-testid="ready"
            >
              <p className="font-display text-2xl font-semibold">I have what I need!</p>
              {props.assumptions.length > 0 && (
                <div>
                  <p className="text-ink-muted">I picked these for you (tell me to change any):</p>
                  <ul className="mt-2 list-inside list-disc">
                    {props.assumptions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
              <form action={sneakPeekAction}>
                <input type="hidden" name="gameId" value={game.id} />
                <KidButton type="submit" icon="play" label="Make my sneak peek" size="large" />
              </form>
            </section>
          )}

          {!building && (
            <form action={chatAction} className="flex flex-col gap-3 sm:flex-row">
              <input type="hidden" name="gameId" value={game.id} />
              <label className="sr-only" htmlFor="message">
                Message to Pixel
              </label>
              <input
                id="message"
                name="message"
                required
                maxLength={500}
                autoComplete="off"
                placeholder="Tell Pixel your idea…"
                className="min-h-target flex-1 rounded-button border-2 border-surface-raised bg-night px-4 text-lg text-ink placeholder:text-ink-muted focus:border-sky"
              />
              <KidButton type="submit" icon="chat" label="Send" variant="sky" />
            </form>
          )}
        </>
      )}
    </main>
  );
}
