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
  games: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  create: 'M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM12 8v8M8 12h8',
  friends:
    'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16.5 11a3 3 0 100-6M18 14.2c1.8.7 3 2.6 3 4.8',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3',
  send: 'M5 12h14M13 6l6 6-6 6',
  launch: 'M12 19V5M6 11l6-6 6 6',
  share: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6h14v-6',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  speaker: 'M4 9.5h4l5-4v13l-5-4H4zM16.5 9a4 4 0 010 6M19 6.5a7.5 7.5 0 010 11',
  close: 'M6 6l12 12M18 6L6 18',
  undo: 'M9 7L4.5 11.5 9 16M5 11.5h9.5a4.5 4.5 0 010 9H12',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5',
  mic: 'M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v4M9 21h6',
  stop: 'M7 7h10v10H7z',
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
