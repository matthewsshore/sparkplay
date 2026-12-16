/**
 * A message sent twice by accident (a double tap on Send, a phone that resends a form) gets one
 * answer from Pixel. Turns on one game run one at a time, and a turn that repeats the kid's last
 * message within a few seconds of Pixel's answer is skipped: the kid sees that answer again.
 */
import { removePersonalInfo, type PixelState } from '@sparkplay/pixel';
import { singleton } from '@/singleton';

/** How soon after Pixel's answer the same words count as sent twice by accident. */
export const REPEAT_WINDOW_MS = 10_000;

const queues = singleton('kid-turn-queues', () => new Map<string, Promise<unknown>>());

/** Runs `turn` after every earlier turn on the same key (a game) has finished. */
export async function oneAtATime<T>(key: string, turn: () => Promise<T>): Promise<T> {
  const before = queues.get(key) ?? Promise.resolve();
  const run = before.then(turn, turn);
  const settled = run.then(
    () => undefined,
    () => undefined,
  );
  queues.set(key, settled);
  try {
    return await run;
  } finally {
    if (queues.get(key) === settled) queues.delete(key);
  }
}

const same = (a: string) => a.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Pixel's answer to the kid's last message when `kidText` repeats it and that answer was saved
 * less than `REPEAT_WINDOW_MS` ago; otherwise undefined (a new message).
 */
export function repeatedAnswer(
  state: PixelState,
  kidText: string,
  savedAt: Date,
  now: Date = new Date(),
): string | undefined {
  const age = now.getTime() - savedAt.getTime();
  if (age < 0 || age >= REPEAT_WINDOW_MS) return undefined;
  const [kid, pixel] = state.messages.slice(-2);
  if (kid?.from !== 'kid' || pixel?.from !== 'pixel') return undefined;
  return same(kid.text) === same(removePersonalInfo(kidText).text) ? pixel.text : undefined;
}
