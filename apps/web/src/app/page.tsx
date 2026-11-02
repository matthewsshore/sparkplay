import { Icon } from '@/components/icon';
import { KidButton } from '@/components/kid-button';

/** Start screen. The kid app ("My games", Pixel chat) replaces this in a later task. */
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-10 px-4 py-10 sm:px-8">
      <header className="flex items-center gap-3">
        <Icon name="sparkle" className="size-10 text-spark" />
        <h1 className="font-display text-4xl font-bold tracking-tight">Sparkplay</h1>
      </header>

      <section className="flex flex-col gap-6 rounded-card bg-surface p-6 sm:p-8">
        <p className="font-display text-2xl font-semibold">
          Hi! I&apos;m Pixel. Let&apos;s make a game together!
        </p>
        <p className="text-ink-muted">
          Tell me your idea, and I&apos;ll help you build it. You can play it when it&apos;s ready.
        </p>
        <div className="flex flex-wrap gap-4">
          <KidButton href="/create" icon="plus" label="Make a game" size="large" />
          <KidButton href="/games" icon="play" label="My games" variant="sky" size="large" />
        </div>
      </section>

      <footer className="mt-auto">
        <KidButton href="/parent" icon="grownups" label="Grown-ups" variant="quiet" />
      </footer>
    </main>
  );
}
