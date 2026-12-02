import { fromPacific, startOfPacificDay } from './time';

/**
 * The report's start time from `?since=`: a `datetime-local` value (Pacific time) or an ISO time;
 * default: today 00:00 Pacific.
 */
export function reportSince(value: string | null | undefined, now = new Date()): Date {
  if (value) {
    const pacific = fromPacific(value);
    if (pacific) return pacific;
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return startOfPacificDay(now);
}
