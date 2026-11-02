import type { ReactNode } from 'react';

/** Form pieces for the grown-ups' screens: large, labelled fields. */
export const INPUT =
  'min-h-target w-full rounded-button border-2 border-surface-raised bg-night px-4 text-lg text-ink placeholder:text-ink-muted focus:border-sky';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="font-semibold">{label}</span>
      {children}
    </label>
  );
}

export function ErrorNote({ error }: { error: string | undefined }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-button bg-coral/15 px-4 py-3 text-coral">
      {error}
    </p>
  );
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-card bg-surface p-6 sm:p-8">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
