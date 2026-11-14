import { pickKidAction, switchPlayerAction } from '@/app/actions';
import { KidButton } from './kid-button';
import { Avatar, KidShell, PixelAvatar } from './kid/ui';

export interface HomeKid {
  id: string;
  name: string;
}

/**
 * The start screen: nobody signed in (welcome; grown-ups sign in), or a family signed in (who's
 * playing?). A picked kid goes straight to My Games.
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
    <KidShell width="narrow" sideNav={false}>
      <div className="flex flex-1 flex-col gap-8 px-5 pb-8 pt-10 lg:items-center lg:justify-center lg:gap-12 lg:text-center">
        <header className="flex items-center gap-3">
          <PixelAvatar />
          <p className="font-display text-[15px] font-bold tracking-[0.12em] text-ink-muted">
            SPARKPLAY
          </p>
        </header>

        {signedIn && kids.length > 0 ? (
          <section className="flex flex-col gap-5">
            <h1 className="font-display text-[28px] font-bold lg:text-[40px]">
              Who&apos;s playing?
            </h1>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:flex lg:flex-wrap lg:justify-center lg:gap-5">
              {kids.map((k) => (
                <li key={k.id} className="lg:w-52">
                  <form action={pickKidAction}>
                    <input type="hidden" name="kidId" value={k.id} />
                    <button
                      type="submit"
                      className="flex w-full flex-col items-center gap-3 rounded-card border border-line bg-surface p-5 font-display text-xl font-bold transition hover:border-sky"
                    >
                      <Avatar name={k.name} size="lg" />
                      {k.name}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className="flex flex-col gap-4">
            <h1 className="font-display text-[32px] font-bold leading-tight lg:text-[48px]">
              Make your own games by talking with Pixel
            </h1>
            <p className="text-[17px] text-ink-muted">
              {signedIn
                ? 'Ask a grown-up to add you in the Grown-ups area, then come back here.'
                : 'Ask a grown-up to sign in first, then pick who is playing.'}
            </p>
          </section>
        )}

        <footer className="mt-auto flex flex-col gap-3 lg:mt-0 lg:w-full lg:max-w-sm">
          {kid && (
            <form action={switchPlayerAction}>
              <KidButton type="submit" icon="home" label="Switch player" variant="outline" wide />
            </form>
          )}
          <KidButton
            href="/parent"
            icon="grownups"
            label={signedIn ? 'Grown-ups' : 'Grown-ups: sign in'}
            variant={signedIn ? 'outline' : 'spark'}
            size={signedIn ? 'normal' : 'large'}
            wide
          />
        </footer>
      </div>
    </KidShell>
  );
}
