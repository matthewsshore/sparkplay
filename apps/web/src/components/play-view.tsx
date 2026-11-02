import type { ReactNode } from 'react';
import { restoreAction } from '@/app/play/actions';
import { ErrorNote } from './form';
import { GameFrame } from './game-frame';
import { KidButton } from './kid-button';

export interface PlayVersion {
  id: string;
  number: number;
  label: string;
  createdAt: Date;
}

/** A launched game: play the current version, see the history, go back to an earlier one. */
export function PlayView(props: {
  game: { id: string; title: string };
  bundleKey: string;
  versions: PlayVersion[];
  error?: string;
  /** The "change something" area (post-launch edits). */
  children?: ReactNode;
}) {
  const [current, ...older] = props.versions;
  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center gap-4">
        <KidButton href="/games" icon="back" label="My games" variant="quiet" />
        <h1 className="font-display text-3xl font-bold">{props.game.title}</h1>
      </div>
      <ErrorNote error={props.error} />
      <GameFrame bundleKey={props.bundleKey} title={props.game.title} />
      {props.children}
      <section className="flex flex-col gap-4 rounded-card bg-surface p-6" data-testid="versions">
        <h2 className="font-display text-2xl font-semibold">Versions</h2>
        <ol className="flex flex-col gap-3">
          {current && (
            <li className="flex flex-wrap items-center justify-between gap-3 rounded-button bg-surface-raised px-4 py-3">
              <span>
                <strong>Version {current.number}</strong> · {current.label}
              </span>
              <span className="rounded-full bg-spark px-3 py-1 text-sm font-semibold text-on-spark">
                Playing now
              </span>
            </li>
          )}
          {older.map((v) => (
            <li
              key={v.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-button px-4 py-3"
            >
              <span>
                <strong>Version {v.number}</strong> · {v.label}
              </span>
              <form action={restoreAction}>
                <input type="hidden" name="gameId" value={props.game.id} />
                <input type="hidden" name="versionId" value={v.id} />
                <KidButton type="submit" icon="back" label="Go back to this one" variant="quiet" />
              </form>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
