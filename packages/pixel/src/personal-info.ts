/**
 * Personal information in what a kid types: emails, phone numbers, web addresses, street
 * addresses, schools and full names. It is removed before the message reaches a model, the
 * transcript or the spec (data minimization), and each removal is logged as a safety event.
 */

export type PersonalInfoKind = 'email' | 'phone' | 'url' | 'address' | 'school' | 'full-name';

const PATTERNS: [PersonalInfoKind, RegExp][] = [
  ['email', /[\w.+-]+@[\w-]+\.[\w.-]+/g],
  ['url', /\b(?:https?:\/\/|www\.)\S+/gi],
  ['phone', /(?:\+?\d[\s().-]?){7,}\d/g],
  [
    'address',
    /\b\d{1,5}\s+(?:[A-Za-z]+\s){0,3}(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|court|ct|boulevard|blvd|way)\b\.?/gi,
  ],
  [
    'school',
    /\b(?:(?:at|go to|from|attend)\s+)?(?:[A-Z][a-z]+\s){1,3}(?:Elementary|Primary|Middle|High|Academy|School)(?:\s+School)?\b/g,
  ],
  // Names are capitalized; only the lead-in may be any case.
  ['full-name', /\b(?:[Mm]y name is|[Ii] am|[Ii]'m|[Cc]all me)\s+[A-Z][a-z]+\s+[A-Z][a-z]+\b/g],
];

export const REMOVED = '[removed]';

export function removePersonalInfo(text: string): { text: string; found: PersonalInfoKind[] } {
  const found: PersonalInfoKind[] = [];
  let out = text;
  for (const [kind, pattern] of PATTERNS) {
    out = out.replace(pattern, (match) => {
      found.push(kind);
      // Keep the lead-in words ("my name is") so the sentence still reads.
      if (kind === 'full-name')
        return match.replace(/\s+[A-Z][a-z]+\s+[A-Z][a-z]+$/, ` ${REMOVED}`);
      return REMOVED;
    });
  }
  return { text: out, found: [...new Set(found)] };
}
