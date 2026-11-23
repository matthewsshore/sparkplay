/**
 * A kid's world, picture first: the world cards (one question at a time, big picture cards,
 * "Surprise me", "Something else"), then picture rounds (tap the picture you like, or ask for a
 * change), then building, then the world itself in its sandboxed frame. Every tap is a small form,
 * so it works without scripts; the page refreshes itself while pictures draw or the world builds.
 */
import Link from 'next/link';
import type { PictureRounds, WorldStepView } from '@sparkplay/pixel';
import { PICTURE_CHANGES, MAX_PICTURE_ROUNDS } from '@sparkplay/pixel';
import { pictureAction, retryWorldAction, worldCardAction } from '@/app/worlds/actions';
import { CardPicture } from './card-picture';
import { Icon } from './icon';
import { KidShell, PixelAvatar, TopBar } from './kid/ui';
import { AutoSpeak, TalkToggle } from './pixel-voice';
import { ReadAloud } from './read-aloud';
import { RefreshEvery } from './refresh-every';

export type WorldScreen =
  | {
      kind: 'cards';
      step: WorldStepView;
      index: number;
      total: number;
      picked: string[];
      previous?: string;
    }
  | { kind: 'drawing'; round: number }
  | { kind: 'pictures'; rounds: PictureRounds; canChange: boolean }
  | { kind: 'building' }
  | { kind: 'ready'; src: string; picture?: string }
  | { kind: 'failed'; error: string };

const EMOJI_FUN: Record<string, string> = {
  'icon:fun-catch': '🌠',
  'icon:fun-find': '🧭',
  'icon:fun-race': '🏁',
};

function Hidden({ worldId, action, step }: { worldId: string; action?: string; step?: string }) {
  return (
    <>
      <input type="hidden" name="worldId" value={worldId} />
      {action && <input type="hidden" name="action" value={action} />}
      {step && <input type="hidden" name="step" value={step} />}
    </>
  );
}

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

export function WorldView({
  worldId,
  title,
  screen,
}: {
  worldId: string;
  title: string;
  screen: WorldScreen;
}) {
  return (
    <KidShell>
      <TopBar
        back={
          screen.kind === 'cards' && screen.previous
            ? `/worlds/${worldId}?step=${screen.previous}`
            : '/worlds'
        }
        backLabel={screen.kind === 'cards' && screen.previous ? 'Back a step' : 'Back to worlds'}
        title={screen.kind === 'cards' ? 'Pixel' : title}
        {...(screen.kind === 'cards' && {
          subtitle: `Step ${screen.index + 1} of ${screen.total}`,
        })}
        leading={<PixelAvatar />}
        trailing={<TalkToggle />}
      />
      <div
        className="flex flex-1 flex-col gap-4 p-4 lg:px-0 lg:pt-8"
        data-testid={`world-${screen.kind}`}
      >
        <Body worldId={worldId} screen={screen} />
      </div>
    </KidShell>
  );
}

function Body({ worldId, screen }: { worldId: string; screen: WorldScreen }) {
  switch (screen.kind) {
    case 'cards':
      return <Cards worldId={worldId} screen={screen} />;
    case 'drawing':
      return (
        <>
          <RefreshEvery seconds={2} />
          <AutoSpeak text="I'm drawing your world!" />
          <Pixel
            text={screen.round > 1 ? "Okay! I'm drawing it again…" : "I'm drawing your world!"}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-[3/2] animate-pulse rounded-card bg-surface-raised" />
            ))}
          </div>
        </>
      );
    case 'pictures':
      return <Pictures worldId={worldId} screen={screen} />;
    case 'building':
      return (
        <>
          <RefreshEvery seconds={2} />
          <AutoSpeak text="Great choice! I'm building your world now." />
          <Pixel text="Great choice! I'm building your world now." />
          <div
            className="aspect-[3/2] animate-pulse rounded-card bg-surface-raised"
            aria-hidden="true"
          />
        </>
      );
    case 'ready':
      return (
        <>
          <Pixel text="Your world is ready! Walk around, collect things and make friends." />
          <iframe
            src={screen.src}
            title="Your world"
            sandbox="allow-scripts"
            className="aspect-[4/3] w-full rounded-card border border-line bg-black lg:aspect-video"
            allow="fullscreen"
          />
          <Link
            href="/worlds"
            className="self-start font-semibold text-sky-soft underline-offset-4 hover:underline"
          >
            All my worlds
          </Link>
        </>
      );
    case 'failed':
      return (
        <>
          <Pixel text="Oops, something went wrong. Let's try again!" />
          <p className="text-sm text-ink-muted">{screen.error}</p>
          <form action={retryWorldAction}>
            <Hidden worldId={worldId} />
            <button
              type="submit"
              className="flex min-h-target-sm items-center gap-2 rounded-xl bg-spark px-5 font-semibold text-on-spark"
            >
              <Icon name="sparkle" className="size-5" /> Try again
            </button>
          </form>
        </>
      );
  }
}

function Cards({
  worldId,
  screen,
}: {
  worldId: string;
  screen: Extract<WorldScreen, { kind: 'cards' }>;
}) {
  const { step } = screen;
  const many = step.pickUpTo > 1;
  return (
    <>
      <AutoSpeak text={step.question} />
      <ol aria-label="Steps" className="flex gap-1.5">
        {Array.from({ length: screen.total }, (_, i) => (
          <li
            key={i}
            className={`h-2 flex-1 rounded-full ${i <= screen.index ? 'bg-sky' : 'bg-line'}`}
          />
        ))}
      </ol>
      <Pixel text={step.question} />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Cards">
        {step.cards.map((card) => {
          const on = screen.picked.includes(card.id);
          return (
            <li key={card.id}>
              <form action={worldCardAction}>
                <Hidden worldId={worldId} action="tap" step={step.id} />
                <input type="hidden" name="card" value={card.id} />
                <button
                  type="submit"
                  aria-pressed={many ? on : undefined}
                  className={`flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-card border-2 p-3 text-center text-[15px] font-semibold transition active:scale-[0.98] ${
                    on ? 'border-sky bg-chip' : 'border-line bg-surface hover:border-sky'
                  }`}
                >
                  {EMOJI_FUN[card.picture] ? (
                    <span aria-hidden="true" className="text-[56px] leading-none lg:text-[64px]">
                      {EMOJI_FUN[card.picture]}
                    </span>
                  ) : (
                    <CardPicture picture={card.picture} />
                  )}
                  {card.label}
                </button>
              </form>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-2.5">
        {many && (
          <form action={worldCardAction}>
            <Hidden worldId={worldId} action="done" step={step.id} />
            <button
              type="submit"
              className="flex min-h-target-sm items-center gap-2 rounded-xl bg-spark px-5 font-semibold text-on-spark"
            >
              <Icon name="sparkle" className="size-5" /> That&apos;s it!
            </button>
          </form>
        )}
        <form action={worldCardAction}>
          <Hidden worldId={worldId} action="surprise" step={step.id} />
          <button
            type="submit"
            className="flex min-h-target-sm items-center gap-2 rounded-xl border-[1.5px] border-sky px-4 font-semibold text-sky-soft hover:bg-chip"
          >
            🎲 Surprise me
          </button>
        </form>
      </div>
      <details className="rounded-card border border-line bg-surface p-3">
        <summary className="cursor-pointer font-semibold">Something else?</summary>
        <form action={worldCardAction} className="mt-3 flex items-center gap-2.5">
          <Hidden worldId={worldId} action="text" step={step.id} />
          <label htmlFor="world-text" className="sr-only">
            Your idea
          </label>
          <input
            id="world-text"
            name="text"
            required
            maxLength={120}
            autoComplete="off"
            placeholder="Type your idea…"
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
    </>
  );
}

function Pictures({
  worldId,
  screen,
}: {
  worldId: string;
  screen: Extract<WorldScreen, { kind: 'pictures' }>;
}) {
  const latest = screen.rounds.rounds.at(-1);
  const round = screen.rounds.rounds.length;
  const say = screen.canChange
    ? 'Here is your world! Tap the picture you like best, or tell me what to change.'
    : 'Tap the picture you like best!';
  return (
    <>
      <AutoSpeak text={say} />
      <Pixel text={say} />
      <p className="text-sm text-ink-muted">
        Pictures {round} of {MAX_PICTURE_ROUNDS}
        {latest?.change && <> · You asked: “{latest.change}”</>}
      </p>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Pictures">
        {latest?.pictures.map((p, i) => (
          <li key={p.id}>
            <form action={pictureAction}>
              <Hidden worldId={worldId} />
              <input type="hidden" name="choose" value={p.id} />
              <button
                type="submit"
                className="block w-full overflow-hidden rounded-card border-2 border-line hover:border-sky focus:border-sky"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- drawn pictures */}
                <img
                  src={p.url}
                  alt={`Picture ${i + 1} of your world`}
                  className="aspect-[3/2] w-full object-cover"
                />
              </button>
            </form>
          </li>
        ))}
      </ul>
      {screen.canChange && (
        <>
          <div className="flex flex-wrap gap-2.5" aria-label="Changes">
            {PICTURE_CHANGES.map((c) => (
              <form key={c.id} action={pictureAction}>
                <Hidden worldId={worldId} />
                <input type="hidden" name="change" value={c.label} />
                <button
                  type="submit"
                  className="flex min-h-target-sm items-center rounded-xl border-[1.5px] border-sky px-4 font-semibold text-sky-soft hover:bg-chip"
                >
                  {c.label}
                </button>
              </form>
            ))}
          </div>
          <form action={pictureAction} className="flex items-center gap-2.5">
            <Hidden worldId={worldId} />
            <label htmlFor="change-text" className="sr-only">
              What should I change?
            </label>
            <input
              id="change-text"
              name="change"
              required
              maxLength={120}
              autoComplete="off"
              placeholder="What should I change?"
              className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-bar px-3.5 text-[15px] text-ink placeholder:text-ink-dim focus:border-sky"
            />
            <button
              type="submit"
              aria-label="Change it"
              className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sky text-on-sky"
            >
              <Icon name="send" className="size-6" />
            </button>
          </form>
        </>
      )}
    </>
  );
}
