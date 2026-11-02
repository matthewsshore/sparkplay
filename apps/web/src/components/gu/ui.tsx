/**
 * Grown-up building blocks (parents and admin), from the mocks (docs/design, screens 10–11):
 * light theme, white cards, pill buttons, Fredoka headings.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';

/** A labelled text input on grown-up pages. */
export const GU_INPUT =
  'min-h-target-sm w-full rounded-xl border-2 border-gu-line bg-white px-4 text-base text-gu-ink focus:border-gu-blue';

export type GuButtonVariant = 'solid' | 'outline' | 'plain' | 'orange';

const BUTTON: Record<GuButtonVariant, string> = {
  solid: 'bg-gu-blue text-white hover:bg-gu-blue-dark',
  outline: 'border-2 border-gu-blue bg-white text-gu-blue hover:bg-gu-blue-soft',
  plain: 'border-2 border-gu-line bg-white text-gu-ink hover:bg-gu-soft',
  orange: 'bg-gu-orange text-gu-on-orange hover:brightness-105',
};

export function guButtonClass(variant: GuButtonVariant = 'solid', small = false): string {
  return `inline-flex items-center justify-center gap-2 rounded-full font-extrabold transition ${
    small ? 'min-h-target-sm px-4 text-sm' : 'min-h-target-sm px-5 text-[15px]'
  } ${BUTTON[variant]}`;
}

export function GuButton(props: {
  label: string;
  variant?: GuButtonVariant;
  small?: boolean;
  type?: 'button' | 'submit';
  href?: string;
}) {
  const className = guButtonClass(props.variant, props.small);
  if (props.href)
    return (
      <Link href={props.href} className={className}>
        {props.label}
      </Link>
    );
  return (
    <button type={props.type ?? 'submit'} className={className}>
      {props.label}
    </button>
  );
}

export function GuCard({
  title,
  action,
  children,
  className = '',
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-gu bg-gu-card p-5 shadow-[0_1px_2px_rgba(27,31,59,0.04)] sm:p-6 ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-gu text-lg font-extrabold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export type GuTone = 'green' | 'amber' | 'blue' | 'gray' | 'red';

const TONES: Record<GuTone, string> = {
  green: 'bg-gu-green-bg text-gu-green',
  amber: 'bg-gu-amber-bg text-gu-amber',
  blue: 'bg-gu-blue-soft text-gu-blue-dark',
  gray: 'bg-gu-soft text-gu-muted',
  red: 'bg-[#fde8e6] text-gu-red',
};

export function GuBadge({ tone, children }: { tone: GuTone; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-3 py-0.5 text-sm font-extrabold ${TONES[tone]}`}>
      {children}
    </span>
  );
}

/** A count bubble (the orange "2" next to "Needs your OK"). */
export function CountBubble({ count }: { count: number }) {
  return (
    <span className="inline-flex size-6 items-center justify-center rounded-full bg-gu-orange text-xs font-extrabold text-gu-on-orange">
      {count}
    </span>
  );
}

export function GuProgress({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className="h-2 overflow-hidden rounded-full bg-gu-line"
    >
      <div className="h-full rounded-full bg-gu-blue" style={{ width: `${pct}%` }} />
    </div>
  );
}

const AVATARS = [
  'bg-gu-orange text-gu-on-orange',
  'bg-[#a8e2c0] text-gu-green',
  'bg-gu-blue-soft text-gu-blue-dark',
];

export function GuAvatar({ name }: { name: string }) {
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden="true"
      className={`flex size-12 shrink-0 items-center justify-center rounded-full font-gu-display text-xl font-semibold ${AVATARS[hash % AVATARS.length]}`}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

const PARENT_TABS = [
  ['/parent', 'Overview'],
  ['/parent/games', 'Games'],
  ['/parent/kids', 'Kids'],
] as const;

/** The parent area's frame: "Sparkplay for parents" and tabs. */
export function ParentShell({
  active,
  children,
}: {
  active?: (typeof PARENT_TABS)[number][0];
  children: ReactNode;
}) {
  return (
    <div className="theme-gu min-h-dvh">
      <header className="border-b border-gu-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link href="/parent" className="font-gu-display text-xl font-semibold">
            Sparkplay <span className="font-normal text-gu-muted">for parents</span>
          </Link>
          {active && (
            <nav aria-label="Parent" className="flex gap-1">
              {PARENT_TABS.map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={href === active ? 'page' : undefined}
                  className={`flex min-h-target-sm items-center rounded-full px-4 font-bold ${
                    href === active
                      ? 'bg-gu-blue-soft text-gu-blue-dark'
                      : 'text-gu-ink hover:bg-gu-soft'
                  }`}
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-8">{children}</main>
    </div>
  );
}
