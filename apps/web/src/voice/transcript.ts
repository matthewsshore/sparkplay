/**
 * Pure helpers for voice input: is a recording just silence, and what text should go in the
 * box. No browser APIs, so they're unit-tested directly.
 */

/** Below this peak level a recording counts as silence (kids far from the mic still pass). */
export const SILENCE_PEAK = 0.02;
/** Text boxes take at most this many characters. */
export const MAX_TEXT = 500;

export function isSilent(samples: Float32Array, threshold = SILENCE_PEAK): boolean {
  for (const v of samples) if (Math.abs(v) >= threshold) return false;
  return true;
}

/**
 * Whisper sometimes "hears" these in silence or noise. When they're all it heard, the kid
 * didn't say anything.
 */
const NOT_SPEECH = [
  /^\[[^\]]*\]$/, // [BLANK_AUDIO], [Music]
  /^\([^)]*\)$/, // (silence), (wind blowing)
  /^thanks?( you)?( so much)?( for watching)?[.!]*$/i,
  /^(please )?subscribe[.!]*$/i,
  /^bye[.!]*$/i,
  /^you[.!]*$/i,
];

/** The text to put in the box: tidied up, or '' when Whisper heard no words. */
export function cleanTranscript(text: string): string {
  const tidy = text
    .replace(/\[[^\]]*\]|\([^)]*\)/g, (m) => (NOT_SPEECH.some((r) => r.test(m)) ? ' ' : m))
    .replace(/\s+/g, ' ')
    .trim();
  if (!tidy || NOT_SPEECH.some((r) => r.test(tidy))) return '';
  return tidy.slice(0, MAX_TEXT);
}

/** Adds spoken words to what's already typed (a kid can type a bit, then talk). */
/** The kid's spoken words added to what they typed, cut at the box's limit (`max`). */
export function joinText(typed: string, spoken: string, max: number = MAX_TEXT): string {
  const before = typed.trim();
  if (!before) return spoken.slice(0, max);
  return `${before} ${spoken}`.slice(0, max);
}

/** Overall download progress (0-100) from per-file progress events. */
export function downloadPercent(
  files: ReadonlyMap<string, { loaded: number; total: number }>,
): number {
  let loaded = 0;
  let total = 0;
  for (const f of files.values()) {
    loaded += f.loaded;
    total += f.total;
  }
  return total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
}
