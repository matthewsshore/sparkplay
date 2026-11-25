/**
 * `pnpm kid-test [--quick]`: start the web app for a real kid test in one command.
 *
 * Reads the keys from `.env.kid-test` at the repo root (ignored by git; made for you, empty, the
 * first time), checks each key with a free request (Claude, OpenAI, Ludo, and how many kids
 * Ludo's credits cover), installs and builds (`--quick` skips that), then runs `pnpm web` with
 * everything real: real builds, Pixel on Claude, pictures by OpenAI, 3D models by Ludo.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  KEYS_FILE,
  KEYS_TEMPLATE,
  LUDO_CREDITS_PER_KID,
  missingKeys,
  parseKeys,
  testEnvironment,
} from './lib/kid-test.ts';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { quick: { type: 'boolean' } },
  strict: true,
});
const root = join(import.meta.dirname, '..');
const file = join(root, KEYS_FILE);

if (!existsSync(file)) {
  writeFileSync(file, KEYS_TEMPLATE, { mode: 0o600 });
  console.log(
    `Made ${KEYS_FILE} in the repo folder. Paste your three keys into it, then run pnpm kid-test again.`,
  );
  process.exit(1);
}
const keys = parseKeys(readFileSync(file, 'utf8'));
const missing = missingKeys(keys);
if (missing.length) {
  console.log(`${KEYS_FILE} is missing: ${missing.join(', ')}. Paste them in and run again.`);
  process.exit(1);
}

/** One free request per key; a key that's refused stops the test before it costs anything. */
async function check(name: string, url: string, headers: Record<string, string>) {
  try {
    const response = await fetch(url, { headers });
    if (response.ok) return response;
    console.log(`✗ ${name}: the key was refused (${response.status}). Check it in ${KEYS_FILE}.`);
  } catch (error) {
    console.log(`✗ ${name}: couldn't reach it (${(error as Error).message}).`);
  }
  return undefined;
}
const [claude, openai, ludo] = await Promise.all([
  check('Claude', 'https://api.anthropic.com/v1/models', {
    'x-api-key': keys.SPARKPLAY_ANTHROPIC_API_KEY!,
    'anthropic-version': '2023-06-01',
  }),
  check('OpenAI', 'https://api.openai.com/v1/models', {
    authorization: `Bearer ${keys.OPENAI_API_KEY!}`,
  }),
  check('Ludo', 'https://api.ludo.ai/api/assets/account', {
    authorization: `ApiKey ${keys.LUDO_API_KEY!}`,
  }),
]);
if (!claude || !openai || !ludo) process.exit(1);
const account = (await ludo.json().catch(() => ({}))) as { credits?: { available?: number } };
const credits = Math.floor(account.credits?.available ?? 0);
console.log(
  `✓ Claude  ✓ OpenAI  ✓ Ludo: ${credits} credits, about ${Math.floor(credits / LUDO_CREDITS_PER_KID)} kids' "Make my own"`,
);
if (credits < LUDO_CREDITS_PER_KID * 3)
  console.log('  Ludo is low on credits: top up at app.ludo.ai before kids start.');

const run = (args: string[]) => {
  const result = spawnSync('pnpm', args, {
    cwd: root,
    stdio: 'inherit',
    env: testEnvironment(keys),
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
};
if (!values.quick) {
  run(['install']);
  run(['build']);
}
console.log('Starting the app with everything real: open http://localhost:3000 (Ctrl+C stops it).');
run(['web']);
