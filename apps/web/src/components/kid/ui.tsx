/**
 * Kid app building blocks, from the mocks (docs/design, screens 1–9): the phone-width shell
 * with a bottom nav, headers, cards, chips, status badges, progress bars and avatars.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../icon';

/**
 * The frame every kid screen lives in. On phones and tablets: a phone-width column with a bottom
 * nav. On computers (lg and up): a sidebar with the nav, and the screen in a wide (games, game
 * pages) or narrow (chats, building) centered column.
 */
export function KidShell({
  children,
  nav,
  width = 'wide',
  sideNav = true,
}: {
  children: ReactNode;
  nav?: NavTab;
  width?: 'wide' | 'narrow';
  /** False before a kid is picked (the nav's pages need one). */
  sideNav?: boolean;
}) {
  return (
    <div className="min-h-dvh bg-night lg:flex">
      {sideNav && <SideNav active={nav} />}
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col lg:max-w-none lg:flex-1">
        <main
          className={`flex flex-1 flex-col lg:mx-auto lg:w-full ${
            width === 'wide' ? 'lg:max-w-[1180px] lg:px-6' : 'lg:max-w-[760px]'
          }`}
        >
          {children}
        </main>
        {nav && <BottomNav active={nav} />}
      </div>
    </div>
  );
}

/** The computer nav: Sparkplay, Games, Create, and switching player. Hidden on phones. */
function SideNav({ active }: { active: NavTab | undefined }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-8 border-r border-line bg-bar px-4 py-6 lg:flex">
      <Link href="/games" className="flex items-center gap-3 px-2">
        <PixelAvatar size="sm" />
        <span className="font-display text-xl font-bold">Sparkplay</span>
      </Link>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {TABS.map((t) => (
          <Link
            key={t.tab}
            href={t.href}
            aria-current={t.tab === active ? 'page' : undefined}
            className={`flex min-h-target items-center gap-3 rounded-xl px-3 text-[16px] font-semibold ${
              t.tab === active
                ? 'bg-chip text-sky-soft'
                : 'text-ink-muted hover:bg-surface hover:text-ink'
            }`}
          >
            <Icon name={t.icon} className="size-6" />
            {t.label}
          </Link>
        ))}
      </nav>
      <Link
        href="/"
        className="mt-auto flex min-h-target items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink-muted hover:bg-surface hover:text-ink"
      >
        <Icon name="grownups" className="size-5" />
        Switch player
      </Link>
    </aside>
  );
}

export type NavTab = 'games' | 'create' | 'friends';

// Friends joins when sharing exists (docs/design screen 8).
const TABS: { tab: NavTab; label: string; icon: IconName; href: string }[] = [
  { tab: 'games', label: 'Games', icon: 'games', href: '/games' },
  { tab: 'create', label: 'Create', icon: 'create', href: '/games/new' },
];

export function BottomNav({ active }: { active: NavTab }) {
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 grid grid-cols-2 border-t border-line bg-bar pb-[env(safe-area-inset-bottom)] lg:hidden"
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
  trailing,
}: {
  back: string;
  backLabel?: string;
  title?: string;
  subtitle?: string;
  leading?: ReactNode;
  /** At the right end, e.g. the "Pixel talks" switch. */
  trailing?: ReactNode;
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
      {trailing}
    </header>
  );
}

/** Pixel's face: a blue rounded square with a sparkle. */
export function PixelAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const box = { sm: 'size-9', md: 'size-11', lg: 'size-24' }[size];
  // Pixel's face: the blue robot's helmet with its screen, glowing eyes and smile.
  return (
    <svg aria-hidden="true" viewBox="0 0 100 84" className={`shrink-0 ${box}`}>
      <circle cx="8" cy="40" r="8" fill="#2a5bc4" />
      <circle cx="92" cy="40" r="8" fill="#2a5bc4" />
      <rect x="8" y="4" width="84" height="72" rx="30" fill="#4f8dff" />
      <rect x="18" y="16" width="64" height="48" rx="18" fill="#0b1020" />
      <ellipse cx="36" cy="38" rx="7" ry="8" fill="#7ff6ff" />
      <ellipse cx="64" cy="38" rx="7" ry="8" fill="#7ff6ff" />
      <path
        d="M43 51 Q50 57 57 51"
        stroke="#7ff6ff"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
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
