/**
 * `pnpm coder --spec <spec.json> [--mode launch|sneak-peek] [--peek <approved peek folder>]
 *   [--attempts 3] [--id <id>]`
 *
 * `pnpm coder --edit <game folder> --request "<edit>" [--spec <edited spec.json>]`
 *
 * Runs the build loop on one Game Spec: the coder writes the game, QA checks it in a sandbox,
 * failures go back to the coder (at most 3 attempts). Prints one line per attempt and the
 * build result as JSON. With --edit, patches a launched game instead (edit mode). Needs SPARKPLAY_ANTHROPIC_API_KEY or ANTHROPIC_API_KEY (or an `ant auth login` profile).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { validateGameManifest, validateGameSpec, type GameManifest } from '@sparkplay/spec';
import { buildGameFromSpec, sandboxQaRunner, type AttemptLog } from './build-loop.js';
import { editGame } from './edit.js';
import { AnthropicModelClient, DEFAULT_MODEL, NO_CREDENTIALS_MESSAGE } from '@sparkplay/model';
import { defaultSandbox } from './sandbox.js';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: {
    spec: { type: 'string' },
    mode: { type: 'string', default: 'launch' },
    attempts: { type: 'string', default: '3' },
    id: { type: 'string' },
    model: { type: 'string', default: DEFAULT_MODEL },
    edit: { type: 'string' },
    peek: { type: 'string' },
    request: { type: 'string' },
  },
  strict: true,
});

if (values.edit) {
  if (!values.request) {
    console.error('Usage: pnpm coder --edit <game folder> --request "<edit>" [--spec <spec.json>]');
    process.exit(2);
  }
  const game = readGame(values.edit);
  const spec = values.spec
    ? validateGameSpec(JSON.parse(readFileSync(values.spec, 'utf8')))
    : undefined;
  if (spec && !spec.ok) {
    console.error(`The spec is not valid:\n${spec.errors.join('\n')}`);
    process.exit(2);
  }
  try {
    const result = await editGame({
      game,
      request: values.request,
      model: new AnthropicModelClient(values.model),
      qa: sandboxQaRunner(),
      ...(spec?.ok && { spec: spec.value }),
      ...(values.id && { id: values.id }),
    });
    console.log(JSON.stringify({ ...result, messages: undefined }, null, 2));
    console.error(
      `${result.ok ? 'PASS' : 'FAIL'}  edit  $${result.totals.costUsd.toFixed(3)}  ` +
        `${(result.totals.durationMs / 1000).toFixed(0)}s  -> ${result.gameDir ?? '(no change)'}`,
    );
    process.exit(result.ok ? 0 : 1);
  } catch (error) {
    stop(error);
  }
}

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
/** A game folder's manifest and scripts (for --edit and --peek). */
function readGame(folder: string): { manifest: GameManifest; scripts?: string; dir: string } {
  const dir = resolve(folder);
  const manifest = validateGameManifest(
    JSON.parse(readFileSync(join(dir, 'src', 'manifest.json'), 'utf8')),
  );
  if (!manifest.ok) {
    console.error(`The manifest in ${folder} is not valid:\n${manifest.errors.join('\n')}`);
    process.exit(2);
  }
  const scriptsFile = join(dir, 'src', 'scripts.ts');
  return {
    manifest: manifest.value,
    ...(existsSync(scriptsFile) && { scripts: readFileSync(scriptsFile, 'utf8') }),
    dir,
  };
}

function stop(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  if (/authentication/i.test(message)) {
    console.error(NO_CREDENTIALS_MESSAGE);
  } else {
    console.error(`The build loop stopped: ${message}`);
  }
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
    ...(values.peek && { approvedPeek: readGame(values.peek) }),
    maxAttempts: Number(values.attempts),
    qa: sandboxQaRunner(),
    ...(values.id && { id: values.id }),
    onAttempt: (a) => console.error(line(a)),
  });
} catch (error) {
  stop(error);
}
// The conversation is long and only needed for edit mode.
console.log(JSON.stringify({ ...result, messages: undefined }, null, 2));
console.error(
  `${result.ok ? 'PASS' : 'FAIL'}  ${result.gameId}  $${result.totals.costUsd.toFixed(3)}  ` +
    `${(result.totals.durationMs / 1000).toFixed(0)}s  -> ${result.gameDir ?? '(no game)'}`,
);
process.exit(result.ok ? 0 : 1);
