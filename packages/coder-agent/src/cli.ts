/**
 * `pnpm coder --spec <spec.json> [--mode launch|sneak-peek] [--attempts 3] [--id <id>]`
 *
 * Runs the build loop on one Game Spec: the coder writes the game, QA checks it in a sandbox,
 * failures go back to the coder (at most 3 attempts). Prints one line per attempt and the
 * build result as JSON. Needs ANTHROPIC_API_KEY (or an `ant auth login` profile).
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { validateGameSpec } from '@sparkplay/spec';
import { buildGameFromSpec, sandboxQaRunner, type AttemptLog } from './build-loop.js';
import { AnthropicModelClient, DEFAULT_MODEL } from './model.js';
import { defaultSandbox } from './sandbox.js';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    spec: { type: 'string' },
    mode: { type: 'string', default: 'launch' },
    attempts: { type: 'string', default: '3' },
    id: { type: 'string' },
    model: { type: 'string', default: DEFAULT_MODEL },
  },
  strict: true,
});

if (!values.spec || (values.mode !== 'launch' && values.mode !== 'sneak-peek')) {
  console.error(
    'Usage: pnpm coder --spec <spec.json> [--mode launch|sneak-peek] [--attempts 3] [--id <id>]',
  );
  process.exit(2);
}
const parsed = validateGameSpec(JSON.parse(readFileSync(values.spec, 'utf8')));
if (!parsed.ok) {
  console.error(`The spec is not valid:\n${parsed.errors.map((e) => `- ${e}`).join('\n')}`);
  process.exit(2);
}
const sandbox = defaultSandbox();
if (!sandbox.isolated) console.error(`Warning: no network sandbox here; using ${sandbox.name}.`);

const line = (a: AttemptLog) =>
  `attempt ${a.attempt} (${a.request}): coder ${a.coder.ok ? 'ok' : 'invalid'} ` +
  `$${a.coder.costUsd.toFixed(3)} ${(a.coder.durationMs / 1000).toFixed(0)}s` +
  (a.qa
    ? `, QA ${a.qa.pass ? 'PASS' : 'FAIL'} (${a.qa.failures} failures) ${(a.qa.durationMs / 1000).toFixed(0)}s`
    : '') +
  (a.qa?.problem ? ` [${a.qa.problem.slice(0, 80)}]` : '');

let result: Awaited<ReturnType<typeof buildGameFromSpec>>;
try {
  result = await buildGameFromSpec({
    spec: parsed.value,
    model: new AnthropicModelClient(values.model),
    mode: values.mode,
    maxAttempts: Number(values.attempts),
    qa: sandboxQaRunner(),
    ...(values.id && { id: values.id }),
    onAttempt: (a) => console.error(line(a)),
  });
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (/authentication/i.test(message)) {
    console.error('No Claude credentials: set ANTHROPIC_API_KEY (or run `ant auth login`).');
  } else {
    console.error(`The build loop stopped: ${message}`);
  }
  process.exit(2);
}
// The conversation is long and only needed for edit mode.
console.log(JSON.stringify({ ...result, messages: undefined }, null, 2));
console.error(
  `${result.ok ? 'PASS' : 'FAIL'}  ${result.gameId}  $${result.totals.costUsd.toFixed(3)}  ` +
    `${(result.totals.durationMs / 1000).toFixed(0)}s  -> ${result.gameDir ?? '(no game)'}`,
);
process.exit(result.ok ? 0 : 1);
