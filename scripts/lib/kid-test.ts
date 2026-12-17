/**
 * The pieces of `pnpm kid-test` that need no network or shell, kept apart so they're tested.
 */

/** The keys file, at the repo root; `.env.*` is ignored by git, so keys never get committed. */
export const KEYS_FILE = '.env.kid-test';

/** The keys a real kid test needs. */
export const REQUIRED_KEYS = ['SPARKPLAY_ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'LUDO_API_KEY'];

/**
 * Everything real: real builds, Pixel on Claude, pictures by OpenAI, models by Ludo; and the
 * production build allows the dev sign-in, plain http (for a tablet) and the admin pages on this
 * laptop (`SPARKPLAY_KID_TEST`).
 */
export const REAL_SETTINGS: Record<string, string> = {
  SPARKPLAY_KID_TEST: '1',
  SPARKPLAY_BUILDER: 'real',
  SPARKPLAY_PIXEL: 'real',
  SPARKPLAY_PICTURES: 'openai',
  SPARKPLAY_CHARACTERS: 'ludo',
};

/** What a new keys file holds: the keys to fill in, and the settings it may change. */
export const KEYS_TEMPLATE = `# Keys for \`pnpm kid-test\` (this file is ignored by git: never commit keys).
# Paste each key after its = sign, with no quotes or spaces.
SPARKPLAY_ANTHROPIC_API_KEY=
OPENAI_API_KEY=
LUDO_API_KEY=

# Optional: change a setting by removing the # (defaults shown).
# SPARKPLAY_CHARACTERS=ludo
# SPARKPLAY_BUILD_CONCURRENCY=2
`;

/** Reads KEY=value lines (blank lines and # comments skipped; quotes around a value removed). */
export function parseKeys(text: string): Record<string, string> {
  const keys: Record<string, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const at = line.indexOf('=');
    if (at <= 0) continue;
    const name = line
      .slice(0, at)
      .trim()
      .replace(/^export\s+/, '');
    const value = line
      .slice(at + 1)
      .trim()
      .replace(/^(['"])(.*)\1$/, '$2');
    if (value) keys[name] = value;
  }
  return keys;
}

/** The required keys the file leaves out or empty. */
export function missingKeys(keys: Record<string, string>): string[] {
  return REQUIRED_KEYS.filter((k) => !keys[k]);
}

/** The app's environment: the real settings, then the file (which may change a setting). */
export function testEnvironment(
  keys: Record<string, string>,
  base: Record<string, string | undefined> = process.env,
): Record<string, string | undefined> {
  return { ...base, ...REAL_SETTINGS, ...keys };
}

/** Ludo credits one kid's "Make my own" takes at most: hero 18, land 4, three things 12. */
export const LUDO_CREDITS_PER_KID = 34;

/** What to do before serving the built app. */
export interface BuildPlan {
  install: boolean;
  build: boolean;
  /** Said before starting, when `--quick` serves a build older than the code. */
  note?: string;
}

/**
 * `--quick` skips installing and building, unless there's no built app yet. `builtAt` is when the
 * web app was last built (undefined: never), `codeAt` when the latest commit was made.
 */
export function buildPlan(quick: boolean, builtAt?: number, codeAt?: number): BuildPlan {
  if (!quick) return { install: true, build: true };
  if (builtAt === undefined)
    return { install: false, build: true, note: 'No built app yet, so building it first.' };
  if (codeAt !== undefined && codeAt > builtAt)
    return {
      install: false,
      build: false,
      note: 'The built app is older than the latest code: run pnpm kid-test without --quick to rebuild it.',
    };
  return { install: false, build: false };
}
