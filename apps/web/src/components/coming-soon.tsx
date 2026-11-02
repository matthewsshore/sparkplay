import { KidButton } from './kid-button';

/** Placeholder for screens built in later tasks. */
export function ComingSoon({ title }: { title: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-8 px-4 py-10 sm:px-8">
      <div>
        <KidButton href="/" icon="back" label="Back" variant="quiet" />
      </div>
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <p className="text-ink-muted">This part is coming soon!</p>
    </main>
  );
}
