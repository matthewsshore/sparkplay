'use client';
/**
 * Build progress (docs/design screen 4): polls the build's status and refreshes the page when
 * it's done. The checklist uses the game's own words ("Drawing the dragon") and only ever shows
 * steps the build has really reached.
 */
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { defaultSteps, stepIndex } from './build-steps';
import { Icon } from './icon';

interface Status {
  status: 'queued' | 'running' | 'passed' | 'failed';
  progress: { stage: string; message: string; attempt?: number } | null;
}

export function BuildProgress({
  buildId,
  kind,
  steps = defaultSteps(),
  compact = false,
}: {
  buildId: string;
  kind: string;
  steps?: string[];
  compact?: boolean;
}) {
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
  const what =
    kind === 'launch' ? 'your game' : kind === 'edit' ? 'your change' : 'your sneak peek';
  return (
    <section aria-live="polite" data-testid="build-progress" className="flex flex-col gap-5">
      {!compact && (
        <div
          className="h-2.5 overflow-hidden rounded-full bg-surface-raised"
          role="progressbar"
          aria-label={`Building ${what}`}
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={current}
        >
          <div
            className="h-full rounded-full bg-spark transition-[width] duration-700"
            style={{ width: `${Math.max(8, (current / steps.length) * 100)}%` }}
          />
        </div>
      )}
      <ol className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
        {steps.map((label, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <li key={label} className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={`flex size-6 shrink-0 items-center justify-center rounded-md ${
                  done
                    ? 'bg-mint text-deep'
                    : now
                      ? 'border-2 border-spark'
                      : 'border-2 border-line'
                }`}
              >
                {done && <Icon name="check" className="size-4" />}
              </span>
              <span
                className={`text-[15px] ${done ? 'font-medium text-ink' : now ? 'font-semibold text-ink' : 'text-ink-dim'}`}
              >
                {label}
                {now && '…'}
                <span className="sr-only">{done ? ' (done)' : now ? ' (now)' : ''}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {status?.progress?.stage === 'fixing' && (
        <p className="text-center text-sm text-ink-muted">
          The builders found a bug and are fixing it.
        </p>
      )}
    </section>
  );
}
