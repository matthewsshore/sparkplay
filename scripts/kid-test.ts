/**
 * `pnpm kid-test [--quick]`: start the web app for a real kid test in one command.
 *
 * Reads the keys from `.env.kid-test` at the repo root (ignored by git; made for you, empty, the
 * first time), checks each key with a free request (Claude, OpenAI, Ludo, and how many kids
 * Ludo's credits cover), installs and builds (`--quick` skips that when the app is already
 * built), then serves the production build (`pnpm web:start`, `next start`, not the slower
 * `next dev`) with everything real: real builds, Pixel on Claude, pictures by OpenAI, 3D models by
 * Ludo.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  buildPlan,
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
/**
 * Claude: one tiny real request (a fraction of a cent). Listing models is free and works with no
 * credit left, so it missed an empty account (the adult test ran out of credit twice).
 */
async function claudeCredit(key: string) {
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'Hi' }],
      }),
    });
    if (response.ok) return response;
    const text = await response.text();
    console.log(
      /credit balance/i.test(text)
        ? '✗ Claude: the account is out of credit. Add credit at console.anthropic.com (Plans & Billing).'
        : `✗ Claude: the key was refused (${response.status}). Check it in ${KEYS_FILE}.`,
    );
  } catch (error) {
    console.log(`✗ Claude: couldn't reach it (${(error as Error).message}).`);
  }
  return undefined;
}
const [claude, openai, ludo] = await Promise.all([
  claudeCredit(keys.SPARKPLAY_ANTHROPIC_API_KEY!),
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
const buildId = join(root, 'apps', 'web', '.next', 'BUILD_ID');
const lastCommit = spawnSync('git', ['log', '-1', '--format=%ct'], { cwd: root, encoding: 'utf8' });
const plan = buildPlan(
  values.quick ?? false,
  existsSync(buildId) ? statSync(buildId).mtimeMs : undefined,
  Number(lastCommit.stdout.trim()) * 1000 || undefined,
);
if (plan.note) console.log(plan.note);
if (plan.install) run(['install']);
if (plan.build) run(['build']);
console.log(
  "Starting the built app with everything real: open http://localhost:3000, or this laptop's network address on port 3000 from a tablet (Ctrl+C stops it).",
);
run(['web:start']);
