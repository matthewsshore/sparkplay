import { validateGameManifest, type GameManifest } from '@sparkplay/spec';

/** Thrown when a manifest is invalid. `errors` has one readable line per problem. */
export class ManifestError extends Error {
  constructor(readonly errors: string[]) {
    super(`Invalid game manifest:\n${errors.map((e) => `- ${e}`).join('\n')}`);
    this.name = 'ManifestError';
  }
}

/** Validates a manifest (shape and cross-references). Throws a {@link ManifestError} if invalid. */
export function loadManifest(input: unknown): GameManifest {
  const result = validateGameManifest(input);
  if (!result.ok) throw new ManifestError(result.errors);
  return result.value;
}
