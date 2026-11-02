/**
 * Simple line icons. Icons are decoration only: they are hidden from screen readers and always
 * shown next to a visible label (see `KidButton`), so pre-readers get the picture and everyone
 * gets the word.
 */
const PATHS = {
  sparkle: 'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z',
  plus: 'M12 5v14M5 12h14',
  play: 'M8 5l11 7-11 7z',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  back: 'M15 5l-7 7 7 7',
  grownups:
    'M8 11a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5m-1-4.5c1-.3 2-.5 3-.5 3 0 6 2 6 5',
  chat: 'M4 5h16v11H9l-5 4z',
} as const;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className ?? 'size-7 shrink-0'}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
