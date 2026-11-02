/**
 * Kid app building blocks, from the mocks (docs/design, screens 1–9): the phone-width shell
 * with a bottom nav, headers, cards, chips, status badges, progress bars and avatars.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../icon';

/** The phone-width column every kid screen lives in (full width on phones). */
export function KidShell({ children, nav }: { children: ReactNode; nav?: NavTab }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-night">
      <div className="flex flex-1 flex-col">{children}</div>
      {nav && <BottomNav active={nav} />}
    </div>
  );
}

export type NavTab = 'games' | 'create' | 'friends';

const TABS: { tab: NavTab; label: string; icon: IconName; href: string }[] = [
  { tab: 'games', label: 'Games', icon: 'games', href: '/games' },
  { tab: 'create', label: 'Create', icon: 'create', href: '/games/new' },
  { tab: 'friends', label: 'Friends', icon: 'friends', href: '/friends' },
];

export function BottomNav({ active }: { active: NavTab }) {
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 grid grid-cols-3 border-t border-line bg-bar pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map((t) => (
        <Link
          key={t.tab}
          href={t.href}
          aria-current={t.tab === active ? 'page' : undefined}
          className={`flex min-h-target flex-col items-center justify-center gap-1 text-[13px] font-medium ${
            t.tab === active ? 'text-sky-soft' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Icon name={t.icon} className="size-6" />
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** A top bar with a back button, as in the Pixel chat and tweak screens. */
export function TopBar({
  back,
  backLabel = 'Back',
  title,
  subtitle,
  leading,
}: {
  back: string;
  backLabel?: string;
  title?: string;
  subtitle?: string;
  leading?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-bar px-4 pb-3 pt-5">
      <Link
        href={back}
        aria-label={backLabel}
        className="flex size-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-surface"
      >
        <Icon name="back" className="size-6" />
      </Link>
      {leading}
      {(title || subtitle) && (
        <div className="flex min-w-0 flex-col">
          {title && <span className="truncate font-display text-lg font-bold">{title}</span>}
          {subtitle && <span className="text-xs font-medium text-ink-muted">{subtitle}</span>}
        </div>
      )}
    </header>
  );
}

/** Pixel's face: a blue rounded square with a sparkle. */
export function PixelAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const box = {
    sm: 'size-9 rounded-[10px]',
    md: 'size-11 rounded-xl',
    lg: 'size-24 rounded-[22px]',
  }[size];
  const icon = { sm: 'size-5', md: 'size-6', lg: 'size-12' }[size];
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center bg-sky text-deep ${box}`}
    >
      <svg viewBox="0 0 24 24" className={icon} fill="currentColor">
        <path d="M12 2c.6 4.6 2.4 7 7 8-4.6 1-6.4 3.4-7 8-.6-4.6-2.4-7-7-8 4.6-1 6.4-3.4 7-8z" />
      </svg>
    </span>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-card border border-line bg-surface ${className}`}>
      {children}
    </section>
  );
}

export type ChipTone = 'done' | 'missing' | 'extra';

/** A game-plan chip: filled in (✓), still missing (dashed), or an extra idea. */
export function Chip({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  const style = {
    done: 'bg-chip text-chip-ink',
    missing: 'border-[1.5px] border-dashed border-spark text-amber',
    extra: 'bg-amber-bg text-amber',
  }[tone];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${style}`}
    >
      {tone === 'done' && <Icon name="check" className="size-3.5" />}
      {children}
    </span>
  );
}

export type GameStatus = 'draft' | 'sneak-peek' | 'launched' | 'archived';

const STATUS: Record<GameStatus, { label: string; className: string }> = {
  draft: { label: 'Draft', className: 'bg-surface-raised text-ink-muted' },
  'sneak-peek': { label: 'Sneak peek', className: 'bg-amber-bg text-amber' },
  launched: { label: 'Launched', className: 'bg-mint-bg text-mint' },
  archived: { label: 'Archived', className: 'bg-surface-raised text-ink-dim' },
};

export function StatusBadge({ status }: { status: GameStatus }) {
  return (
    <span
      className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${STATUS[status].className}`}
    >
      {STATUS[status].label}
    </span>
  );
}

/** A thin progress bar; `label` is read by screen readers. */
export function ProgressBar({
  value,
  max,
  label,
  tone = 'sky',
  thick = false,
}: {
  value: number;
  max: number;
  label: string;
  tone?: 'sky' | 'spark';
  thick?: boolean;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={`overflow-hidden rounded-full bg-surface-raised ${thick ? 'h-2.5' : 'h-1.5'}`}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${tone === 'spark' ? 'bg-spark' : 'bg-sky'}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

const AVATAR_COLORS = ['bg-spark', 'bg-mint', 'bg-sky', 'bg-amber', 'bg-[#c9c9f2]'];

/** A letter avatar in a rounded square; the color is stable per name. */
export function Avatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const box = size === 'lg' ? 'size-12 rounded-[14px] text-xl' : 'size-10 rounded-xl text-lg';
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center font-display font-bold text-deep ${box} ${AVATAR_COLORS[hash % AVATAR_COLORS.length]}`}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Small print under actions ("Uses 1 of your 2 launches left"). */
export function FinePrint({ children }: { children: ReactNode }) {
  return <p className="text-center text-xs text-ink-muted">{children}</p>;
}
