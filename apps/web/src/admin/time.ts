/**
 * Times in the admin pages and the kid-test report are Pacific time (Matt, 2026-12-02): the
 * server runs on UTC, so "local time" there read 8 hours off. Daylight saving is handled (PST in
 * winter, PDT in summer).
 */
export const ADMIN_TIME_ZONE = 'America/Los_Angeles';

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: ADMIN_TIME_ZONE, ...options });
const dateTimeFormat = format({ dateStyle: 'short', timeStyle: 'short' });
const timeFormat = format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dayFormat = format({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const partsFormat = format({
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** "12/2/26, 6:10 PM PT" */
export function pacificDateTime(d: Date): string {
  return `${dateTimeFormat.format(d)} PT`;
}

/** "18:10" (24-hour, for the report's lists) */
export function pacificTime(d: Date | null | undefined): string {
  return d ? timeFormat.format(d) : '-';
}

/** "Wed, Dec 2, 2026" */
export function pacificDay(d: Date): string {
  return dayFormat.format(d);
}

/** The Pacific wall clock at `d`, as numbers. */
function wall(d: Date) {
  const p = Object.fromEntries(partsFormat.formatToParts(d).map((x) => [x.type, x.value]));
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour),
    minute: Number(p.minute),
    second: Number(p.second),
  };
}

/** Minutes Pacific time is behind UTC at `d` (480 in winter, 420 in summer). */
function behind(d: Date): number {
  const w = wall(d);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return Math.round((d.getTime() - asUtc) / 60_000);
}

/** A Pacific wall-clock time ("2026-12-02T09:30", as a `datetime-local` gives it) as a Date. */
export function fromPacific(local: string): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(local);
  if (!m) return undefined;
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!, +(m[6] ?? 0));
  // The offset at that moment (around a daylight-saving change, the offset an hour later).
  const first = new Date(guess + behind(new Date(guess)) * 60_000);
  return new Date(guess + behind(first) * 60_000);
}

/** `d` as a Pacific `datetime-local` value ("2026-12-02T09:30"). */
export function toPacific(d: Date): string {
  const w = wall(d);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${w.year}-${two(w.month)}-${two(w.day)}T${two(w.hour)}:${two(w.minute)}`;
}

/** Midnight Pacific time on the day of `now`. */
export function startOfPacificDay(now = new Date()): Date {
  return fromPacific(`${toPacific(now).slice(0, 10)}T00:00`)!;
}
