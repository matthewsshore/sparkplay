'use client';
/**
 * Build progress for the kid: polls the build's status and refreshes the page when it's done.
 * Steps are shown as big icons with words, so pre-readers can follow along.
 */
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface Status {
  status: 'queued' | 'running' | 'passed' | 'failed';
  progress: { stage: string; message: string; attempt?: number } | null;
}

export const STEPS = [
  { stage: 'queued', label: 'Getting ready' },
  { stage: 'building', label: 'Building' },
  { stage: 'testing', label: 'Testing' },
  { stage: 'packing', label: 'Almost done' },
] as const;

export function stepIndex(stage: string | undefined): number {
  if (stage === 'fixing') return 2;
  if (stage === 'designing') return 1;
  const i = STEPS.findIndex((s) => s.stage === stage);
  return i < 0 ? 0 : i;
}

export function BuildProgress({ buildId, kind }: { buildId: string; kind: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      try {
        const response = await fetch(`/api/builds/${buildId}`, { cache: 'no-store' });
        if (response.ok) {
          const next = (await response.json()) as Status;
          if (stopped) return;
          setStatus(next);
          if (next.status === 'passed' || next.status === 'failed') {
            router.refresh();
            return;
          }
        }
      } catch {
        // Try again on the next tick.
      }
      if (!stopped) timer = setTimeout(() => void poll(), 1000);
    };
    let timer = setTimeout(() => void poll(), 300);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [buildId, router]);

  const current = stepIndex(status?.progress?.stage ?? status?.status);
  const message =
    status?.progress?.message ??
    (kind === 'launch' ? 'Building your whole game' : 'Building your sneak peek');
  return (
    <section
      aria-live="polite"
      className="flex flex-col gap-6 rounded-card bg-surface p-6 sm:p-8"
      data-testid="build-progress"
    >
      <p className="font-display text-2xl font-semibold">{message}…</p>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STEPS.map((step, i) => (
          <li
            key={step.stage}
            className={`flex min-h-target items-center justify-center rounded-button px-3 text-center font-semibold ${
              i < current
                ? 'bg-mint/20 text-mint'
                : i === current
                  ? 'animate-pulse bg-spark text-on-spark'
                  : 'bg-surface-raised text-ink-muted'
            }`}
          >
            {i < current ? '✓ ' : ''}
            {step.label}
          </li>
        ))}
      </ol>
      {status?.progress?.stage === 'fixing' && (
        <p className="text-ink-muted">The builders found a bug and are fixing it.</p>
      )}
    </section>
  );
}
