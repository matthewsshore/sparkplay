import { pickKidAction, switchPlayerAction } from '@/app/actions';
import { createGameAction } from '@/app/games/actions';
import { Icon } from './icon';
import { KidButton } from './kid-button';

export interface HomeKid {
  id: string;
  name: string;
}

/**
 * The start screen in its three states: nobody signed in (welcome, grown-ups sign in), a family
 * signed in (who's playing?), and a kid picked (make a game / my games).
 */
export function HomeView({
  signedIn,
  kids,
  kid,
}: {
  signedIn: boolean;
  kids: HomeKid[];
  kid: HomeKid | undefined;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-10 px-4 py-10 sm:px-8">
      <header className="flex items-center gap-3">
        <Icon name="sparkle" className="size-10 text-spark" />
        <h1 className="font-display text-4xl font-bold tracking-tight">Sparkplay</h1>
      </header>

      {kid ? (
        <section className="flex flex-col gap-6 rounded-card bg-surface p-6 sm:p-8">
          <p className="font-display text-2xl font-semibold">
            Hi {kid.name}! I&apos;m Pixel. Let&apos;s make a game together!
          </p>
          <p className="text-ink-muted">
            Tell me your idea, and I&apos;ll help you build it. You can play it when it&apos;s
            ready.
          </p>
          <div className="flex flex-wrap gap-4">
            <form action={createGameAction}>
              <KidButton type="submit" icon="plus" label="Make a game" size="large" />
            </form>
            <KidButton href="/games" icon="play" label="My games" variant="sky" size="large" />
          </div>
        </section>
      ) : signedIn && kids.length > 0 ? (
        <section className="flex flex-col gap-6">
          <h2 className="font-display text-3xl font-semibold">Who&apos;s playing?</h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {kids.map((k) => (
              <li key={k.id}>
                <form action={pickKidAction}>
                  <input type="hidden" name="kidId" value={k.id} />
                  <button
                    type="submit"
                    className="flex min-h-target-lg w-full items-center gap-4 rounded-card bg-surface px-6 py-4 text-left font-display text-2xl font-semibold hover:bg-surface-raised"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-12 shrink-0 items-center justify-center rounded-full bg-spark text-on-spark"
                    >
                      {k.name.slice(0, 1).toUpperCase()}
                    </span>
                    {k.name}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="flex flex-col gap-6 rounded-card bg-surface p-6 sm:p-8">
          <p className="font-display text-2xl font-semibold">
            Hi! I&apos;m Pixel. Let&apos;s make games together!
          </p>
          <p className="text-ink-muted">
            {signedIn
              ? 'Ask a grown-up to add you in the Grown-ups area, then come back here.'
              : 'Ask a grown-up to sign in first, then pick who is playing.'}
          </p>
        </section>
      )}

      <footer className="mt-auto flex flex-wrap gap-4">
        {kid && (
          <form action={switchPlayerAction}>
            <KidButton type="submit" icon="home" label="Switch player" variant="quiet" />
          </form>
        )}
        <KidButton href="/parent" icon="grownups" label="Grown-ups" variant="quiet" />
      </footer>
    </main>
  );
}
