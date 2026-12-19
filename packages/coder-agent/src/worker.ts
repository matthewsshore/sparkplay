/**
 * The build worker: runs the build loop (and the template rescue and the shipped check) in its
 * own process at a lower CPU priority, so a build never freezes the web server that answers kids'
 * taps (TASKS: Speed). Everything the build starts (sandboxed QA, its type check and lint, Vite,
 * the browser) inherits the lower priority. One process per call; it exits when the call ends.
 *
 * The web server imports only this file (`@sparkplay/coder-agent/worker`): loading the whole
 * coder agent takes most of a second of the server's thread.
 */
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { ModelClient } from '@sparkplay/model';
import type { ShippedCheck } from '@sparkplay/qa';
import type { GameManifest } from '@sparkplay/spec';
import type { AttemptLog, BuildArt, BuildOptions, BuildResult, QaRunner } from './build-loop.js';
export { repoRoot } from './manual.js';
// QA's production build, when it is of the game as it is now (light: no QA or Playwright).
export { reusableBuild } from '@sparkplay/qa/build-reuse';
// The scores of the game a build delivers (light: types only).
export { deliveredScores, type DeliveredScores } from './delivered.js';
import type { EditOptions, EditResult } from './edit.js';
import type { buildFromTemplate, TemplateResult } from './template.js';

/** How much lower the build runs than the web server (`nice`, 0-19; default 10). */
export const BUILD_NICENESS = 10;

/**
 * The model the worker makes for itself (a model client can't cross processes): `name`, a
 * function exported by `module`, returns it. Default: Claude (`AnthropicModelClient`, the key
 * from the environment).
 */
export interface WorkerModel {
  module: string;
  name: string;
}

export type WorkerFn =
  'buildGameFromSpec' | 'editGame' | 'buildFromTemplate' | 'checkShipped' | 'priority';

/** What the web server sends the worker (once). */
export interface WorkerRequest {
  fn: WorkerFn;
  args: unknown[];
  model?: WorkerModel;
  /** The sandboxed QA's layers (undefined: the call's default QA). */
  qaLayers?: readonly string[] | null;
  /** Send each attempt's log back as it happens. */
  onAttempt?: boolean;
  /**
   * The build's art is still being made here (`BuildOptions.art`): the worker waits for an
   * `art` message (`WorkerArt`) when it needs it, and codes meanwhile.
   */
  art?: boolean;
}

/** What the web server sends the worker after the request: the art, once it's made. */
export type WorkerArt = { type: 'art'; value?: BuildArt };

export type WorkerReply =
  | { type: 'attempt'; log: AttemptLog }
  | { type: 'done'; value: unknown }
  | { type: 'error'; message: string; stack?: string };

/** The options of a call made through the worker: the model is the worker's own. */
type InWorker<T> = Omit<T, 'model' | 'qaModel'> & { model?: ModelClient };

export interface WorkerAgentOptions {
  /** Default: Claude. */
  model?: WorkerModel;
  /** Default `BUILD_NICENESS`. */
  niceness?: number;
}

export interface WorkerAgent {
  buildGameFromSpec(options: InWorker<BuildOptions>): Promise<BuildResult>;
  editGame(options: InWorker<EditOptions>): Promise<EditResult>;
  buildFromTemplate(options: Parameters<typeof buildFromTemplate>[0]): Promise<TemplateResult>;
  /** A QA runner the worker can rebuild on its side (only these cross into the worker). */
  sandboxQaRunner(layers?: readonly string[]): QaRunner;
  checkShipped(distDir: string, manifest: Pick<GameManifest, 'display'>): Promise<ShippedCheck>;
  /** The worker's CPU priority as the system reports it (for tests and health checks). */
  priority(): Promise<number>;
}

let niceAvailable: boolean | undefined;
/** `command` run through `nice` where there is one (Linux, macOS), else as it is. */
export function lowPriority(command: readonly string[], niceness = BUILD_NICENESS): string[] {
  niceAvailable ??=
    process.platform !== 'win32' && spawnSync('nice', ['-n', '0', 'true']).status === 0;
  return niceAvailable && niceness > 0
    ? ['nice', '-n', String(niceness), ...command]
    : [...command];
}

/** The worker's entry and Node flags: the built file, or the TypeScript source under tests. */
function workerCommand(): string[] {
  const fromSource = import.meta.url.endsWith('.ts');
  const entry = fileURLToPath(
    new URL(`./build-worker.${fromSource ? 'ts' : 'js'}`, import.meta.url),
  );
  if (!fromSource) return [process.execPath, entry];
  return [
    process.execPath,
    '--experimental-transform-types',
    '--disable-warning=ExperimentalWarning',
    '--conditions=source',
    '--import',
    fileURLToPath(new URL('./source-loader.mjs', import.meta.url)),
    entry,
  ];
}

const QA_LAYERS = Symbol('qa layers');
type TaggedRunner = QaRunner & { [QA_LAYERS]?: readonly string[] | null };

/** Splits a call's options into what crosses to the worker and what stays here. */
function crossing(options: Record<string, unknown>): {
  data: Record<string, unknown>;
  qaLayers?: readonly string[] | null;
  onAttempt?: (log: AttemptLog) => void;
  art?: PromiseLike<BuildArt>;
} {
  // The model and the QA model are the worker's own; the art follows when it's made.
  const data = { ...options };
  const { qa, onAttempt, art } = data;
  for (const key of ['model', 'qaModel', 'qa', 'onAttempt', 'art']) delete data[key];
  for (const [key, value] of Object.entries(data))
    if (typeof value === 'function') throw new Error(`The build worker can't take ${key}.`);
  let qaLayers: readonly string[] | null | undefined;
  if (qa !== undefined) {
    const layers = (qa as TaggedRunner)[QA_LAYERS];
    if (layers === undefined)
      throw new Error(
        "The build worker only runs the sandboxed QA (this agent's sandboxQaRunner).",
      );
    qaLayers = layers;
  }
  return {
    data,
    ...(qaLayers !== undefined && { qaLayers }),
    ...(typeof onAttempt === 'function' && {
      onAttempt: onAttempt as (log: AttemptLog) => void,
    }),
    ...(art !== undefined && { art: art as PromiseLike<BuildArt> }),
  };
}

export function workerAgent(options: WorkerAgentOptions = {}): WorkerAgent {
  const niceness = options.niceness ?? BUILD_NICENESS;

  const call = <T>(
    fn: WorkerFn,
    args: unknown[],
    extra: {
      qaLayers?: readonly string[] | null;
      onAttempt?: (log: AttemptLog) => void;
      art?: PromiseLike<BuildArt>;
    } = {},
  ): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const [bin, ...rest] = lowPriority(workerCommand(), niceness);
      const child = spawn(bin!, rest, {
        stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
        serialization: 'advanced',
      });
      let settled = false;
      const sendArt = (art: WorkerArt) => {
        if (!settled && child.connected) child.send(art);
      };
      const settle = (action: () => void) => {
        if (settled) return;
        settled = true;
        action();
      };
      child.on('message', (reply: WorkerReply) => {
        if (reply.type === 'attempt') extra.onAttempt?.(reply.log);
        else if (reply.type === 'done') settle(() => resolve(reply.value as T));
        else
          settle(() => {
            const error = new Error(reply.message);
            if (reply.stack) error.stack = reply.stack;
            reject(error);
          });
      });
      child.on('error', (error) => settle(() => reject(error)));
      child.on('exit', (code, signal) =>
        settle(() =>
          reject(
            new Error(`The build worker stopped (${signal ?? `exit ${code}`}) before it answered.`),
          ),
        ),
      );
      const request: WorkerRequest = {
        fn,
        args,
        ...(options.model && { model: options.model }),
        ...(extra.qaLayers !== undefined && { qaLayers: extra.qaLayers }),
        ...(extra.onAttempt && { onAttempt: true }),
        ...(extra.art && { art: true }),
      };
      child.send(request);
      // The art goes over once it's made (none if making it failed: the usual look).
      if (extra.art)
        Promise.resolve(extra.art).then(
          (value) => sendArt({ type: 'art', value }),
          () => sendArt({ type: 'art' }),
        );
    });

  const loopCall = async <T>(fn: WorkerFn, opts: object) => {
    const { data, ...extra } = crossing(opts as Record<string, unknown>);
    return call<T>(fn, [data], extra);
  };

  return {
    buildGameFromSpec: (opts) => loopCall<BuildResult>('buildGameFromSpec', opts),
    editGame: (opts) => loopCall<EditResult>('editGame', opts),
    buildFromTemplate: (opts) => loopCall<TemplateResult>('buildFromTemplate', opts),
    sandboxQaRunner(layers) {
      const runner: TaggedRunner = () =>
        Promise.reject(new Error('This QA runner only runs inside the build worker.'));
      runner[QA_LAYERS] = layers ?? null;
      return runner;
    },
    checkShipped: (distDir, manifest) => call<ShippedCheck>('checkShipped', [distDir, manifest]),
    priority: () => call<number>('priority', []),
  };
}
