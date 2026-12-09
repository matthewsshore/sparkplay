/**
 * Each build attempt's game code, kept beside its QA report (`.builds/<id>/attempt-N/code/`), so
 * an unclear failure can be rebuilt exactly and replayed later (`pnpm coder --attempt <dir>`),
 * not just read about. Only text is kept: the manifest and scripts the coder wrote, the scenarios
 * QA checked them against, and how the game was written (the made models, world look and land
 * by path). An attempt whose answer wasn't a valid game keeps the coder's last answer instead.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ModelMessage } from '@sparkplay/model';
import { savePromises, saveSpecScenarios, type Scenario } from '@sparkplay/qa';
import type { DesignPromise, GameManifest } from '@sparkplay/spec';
import type { MadeModel } from './models.js';
import type { WorldArt } from './world-look.js';
import { writeGame, type WrittenGame } from './writer.js';

/** How the game was written (`writeGame`'s options, all paths and plain data). */
export interface AttemptWrite {
  sneakPeek?: boolean;
  made?: readonly MadeModel[];
  look?: WorldArt;
  land?: string;
}

export interface AttemptCode {
  manifest?: GameManifest;
  scripts?: string;
  /** The scenarios QA checked this attempt against (`scenarios/spec-N.json`). */
  scenarios?: readonly Scenario[];
  /** The design's promises QA checked it against (`promises.json`). */
  promises?: readonly DesignPromise[];
  write?: AttemptWrite;
  /** The coder's last answer, for an attempt that wasn't a valid game. */
  answer?: string;
}

const CODE = 'code';

/** The text of the last assistant message (the coder's answer). */
export function lastAnswer(messages: readonly ModelMessage[]): string | undefined {
  const message = [...messages].reverse().find((m) => m.role === 'assistant');
  if (!message) return undefined;
  if (typeof message.content === 'string') return message.content;
  return message.content
    .map((block) => ('text' in block && typeof block.text === 'string' ? block.text : ''))
    .join('\n');
}

export function saveAttemptCode(attemptDir: string, code: AttemptCode): string {
  const dir = join(attemptDir, CODE);
  mkdirSync(dir, { recursive: true });
  const json = (name: string, value: unknown) =>
    writeFileSync(join(dir, name), `${JSON.stringify(value, null, 2)}\n`);
  if (code.manifest) json('manifest.json', code.manifest);
  if (code.scripts !== undefined) writeFileSync(join(dir, 'scripts.ts'), code.scripts);
  if (code.scenarios) json('scenarios.json', code.scenarios);
  if (code.promises) json('promises.json', code.promises);
  if (code.write) json('write.json', code.write);
  if (code.answer !== undefined) writeFileSync(join(dir, 'answer.txt'), code.answer);
  return dir;
}

export function loadAttemptCode(attemptDir: string): AttemptCode {
  const dir = join(attemptDir, CODE);
  if (!existsSync(dir)) throw new Error(`No game code kept in ${attemptDir}`);
  const read = (name: string) =>
    existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8') : undefined;
  const json = <T>(name: string) => {
    const text = read(name);
    return text === undefined ? undefined : (JSON.parse(text) as T);
  };
  const manifest = json<GameManifest>('manifest.json');
  const scripts = read('scripts.ts');
  const scenarios = json<Scenario[]>('scenarios.json');
  const write = json<AttemptWrite>('write.json');
  const promises = json<DesignPromise[]>('promises.json');
  const answer = read('answer.txt');
  return {
    ...(manifest && { manifest }),
    ...(scripts !== undefined && { scripts }),
    ...(scenarios && { scenarios }),
    ...(write && { write }),
    ...(promises && { promises }),
    ...(answer !== undefined && { answer }),
  };
}

/**
 * Writes a kept attempt's game again, exactly as it was built, into `<root>/<id>` with its
 * scenarios, ready for QA. Throws for an attempt that wasn't a valid game (read its answer).
 */
export function rewriteAttempt(
  attemptDir: string,
  options: { id: string; root?: string },
): WrittenGame & { scenarios: readonly Scenario[] } {
  const code = loadAttemptCode(attemptDir);
  if (!code.manifest)
    throw new Error(
      `Attempt in ${attemptDir} wasn't a valid game; its answer is in code/answer.txt`,
    );
  const written = writeGame(code.manifest, code.scripts, {
    id: options.id,
    ...(options.root && { root: options.root }),
    ...code.write,
  });
  const scenarios = code.scenarios ?? [];
  saveSpecScenarios(written.dir, scenarios);
  savePromises(written.dir, code.promises ?? []);
  return { ...written, scenarios };
}
