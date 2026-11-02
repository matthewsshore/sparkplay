/**
 * Validation errors that an AI agent can read and act on.
 *
 * Every error is one line: `<path>: <what is wrong>. <hint>`, for example
 * `scenes.0.spawns.2.entity: Unknown entity "strar". Did you mean "star"? Known entities: "dragon", "star".`
 */
import { z } from 'zod';

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

/** Formats a path like `scenes.0.spawns.2.entity` (`(root)` for the top level). */
export function formatPath(path: readonly PropertyKey[]): string {
  return path.length > 0 ? path.map(String).join('.') : '(root)';
}

/** Formats zod issues as one readable line each, e.g. `core.win.value.count: Too small...`. */
export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${formatPath(issue.path)}: ${issue.message}`);
}

/** Edit distance between two strings (insert, delete, replace each cost 1). */
export function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    prev = curr;
  }
  return prev[b.length]!;
}

/** The closest candidate to `input`, if it is close enough to be a likely typo. */
export function didYouMean(input: string, candidates: readonly string[]): string | undefined {
  const needle = input.toLowerCase();
  let best: string | undefined;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    const distance = editDistance(needle, candidate.toLowerCase());
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  const maxDistance = Math.max(2, Math.floor(needle.length / 3));
  return bestDistance <= maxDistance ? best : undefined;
}

const MAX_LISTED = 20;

/** `"a", "b", "c"` (shortened if long). */
export function quoteList(values: readonly unknown[]): string {
  const shown = values.slice(0, MAX_LISTED).map((v) => JSON.stringify(v));
  if (values.length > MAX_LISTED) shown.push(`and ${values.length - MAX_LISTED} more`);
  return shown.length > 0 ? shown.join(', ') : '(none)';
}

/** `Did you mean "star"? ` when there is a likely typo, otherwise an empty string. */
export function suggestion(input: unknown, candidates: readonly string[]): string {
  if (typeof input !== 'string') return '';
  const match = didYouMean(input, candidates);
  return match !== undefined && match !== input ? `Did you mean ${JSON.stringify(match)}? ` : '';
}

function describeInput(input: unknown): string {
  if (input === null) return 'null';
  if (Array.isArray(input)) return 'a list';
  if (typeof input === 'object') return 'an object';
  return `${typeof input} ${JSON.stringify(input)}`;
}

/**
 * A zod error map that explains unknown keys, bad enum values and bad union types with the
 * allowed values and a "did you mean" hint. Other issues keep zod's default message.
 * Pass it to `safeParse(input, { error: readableErrorMap })`.
 */
export const readableErrorMap: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case 'unrecognized_keys': {
      const inst = issue.inst;
      const allowed = inst instanceof z.ZodObject ? Object.keys(inst.shape) : [];
      const keys = issue.keys;
      const [first] = keys;
      const what =
        keys.length === 1
          ? `Unknown key ${JSON.stringify(first)}`
          : `Unknown keys ${quoteList(keys)}`;
      const hint = keys.length === 1 ? suggestion(first, allowed) : '';
      return `${what}. ${hint}Allowed keys: ${quoteList(allowed)}.`;
    }
    case 'invalid_value': {
      const values = issue.values.filter((v): v is string => typeof v === 'string');
      if (issue.values.length === 1) {
        return `Must be ${JSON.stringify(issue.values[0])}, got ${describeInput(issue.input)}.`;
      }
      return `Invalid value ${JSON.stringify(issue.input)}. ${suggestion(issue.input, values)}Expected one of: ${quoteList(issue.values)}.`;
    }
    case 'invalid_union': {
      if (issue.discriminator === undefined) return undefined;
      const key = issue.discriminator;
      const rawOptions: unknown = issue.options;
      const options = Array.isArray(rawOptions)
        ? rawOptions.filter((v): v is string => typeof v === 'string')
        : [];
      const input: unknown = issue.input;
      if (input === null || typeof input !== 'object' || Array.isArray(input)) {
        return `Expected an object with a ${JSON.stringify(key)} key, got ${describeInput(input)}.`;
      }
      const value = (input as Record<string, unknown>)[key];
      if (value === undefined) {
        return `Missing ${JSON.stringify(key)}. Expected one of: ${quoteList(options)}.`;
      }
      return `Unknown ${key} ${JSON.stringify(value)}. ${suggestion(value, options)}Expected one of: ${quoteList(options)}.`;
    }
    case 'invalid_key': {
      // A bad record key: show the key and the nested reason instead of zod's generic text.
      const nested = issue.issues[0]?.message;
      return nested ?? `Invalid key ${JSON.stringify(issue.input)}.`;
    }
    case 'invalid_type': {
      if (issue.input === undefined) return `Missing required value (expected ${issue.expected}).`;
      return `Expected ${issue.expected}, got ${describeInput(issue.input)}.`;
    }
    default:
      return undefined;
  }
};

/** Runs `schema.safeParse` with {@link readableErrorMap} and returns readable errors. */
export function validateWith<S extends z.ZodType>(
  schema: S,
  input: unknown,
): ValidationResult<z.output<S>> {
  const result = schema.safeParse(input, { error: readableErrorMap });
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, errors: formatIssues(result.error) };
}
