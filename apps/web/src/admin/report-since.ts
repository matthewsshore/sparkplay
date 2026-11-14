/** The report's start time from `?since=` (a `datetime-local` value or ISO), default: today 00:00. */
export function reportSince(value: string | null | undefined, now = new Date()): Date {
  const parsed = value ? new Date(value) : null;
  if (parsed && !Number.isNaN(parsed.getTime())) return parsed;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return today;
}
