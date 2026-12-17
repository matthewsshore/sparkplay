/**
 * The build worker's own process (`worker.ts` starts it): runs one build-loop call (a build, an
 * edit, the template rescue or the shipped check) away from the web server, at a lower CPU
 * priority, and answers over IPC. The model is made here from its description, since a model
 * client can't cross processes.
 */
import type { ModelClient } from '@sparkplay/model';
import type { AttemptLog } from './build-loop.js';
import type { BuildArt } from './build-loop.js';
import type { WorkerArt, WorkerModel, WorkerReply, WorkerRequest } from './worker.js';

const send = (reply: WorkerReply) =>
  new Promise<void>((done) => {
    process.send!(reply, () => done());
  });

async function makeModel(model: WorkerModel | undefined): Promise<ModelClient> {
  if (!model) {
    const { AnthropicModelClient } = await import('@sparkplay/model');
    return new AnthropicModelClient();
  }
  const module = (await import(model.module)) as Record<string, unknown>;
  const make = module[model.name];
  if (typeof make !== 'function')
    throw new Error(`${model.module} has no function ${model.name} to make the model.`);
  return await (make as () => ModelClient | Promise<ModelClient>)();
}

/** The art the web server sends once it's made (`WorkerRequest.art`). */
let artArrived: (art: BuildArt | undefined) => void = () => undefined;
const art = new Promise<BuildArt | undefined>((resolve) => {
  artArrived = resolve;
});

async function run(request: WorkerRequest): Promise<unknown> {
  const agent = await import('./index.js');
  const qa = () => agent.sandboxQaRunner(request.qaLayers ?? undefined);
  const onAttempt = request.onAttempt
    ? (log: AttemptLog) => void send({ type: 'attempt', log })
    : undefined;
  switch (request.fn) {
    case 'buildGameFromSpec': {
      const options = request.args[0] as Omit<
        Parameters<typeof agent.buildGameFromSpec>[0],
        'model'
      >;
      return agent.buildGameFromSpec({
        ...options,
        model: await makeModel(request.model),
        ...(request.qaLayers !== undefined && { qa: qa() }),
        ...(onAttempt && { onAttempt }),
        ...(request.art && { art: art.then((value) => value ?? {}) }),
      });
    }
    case 'editGame': {
      const options = request.args[0] as Omit<Parameters<typeof agent.editGame>[0], 'model'>;
      return agent.editGame({
        ...options,
        model: await makeModel(request.model),
        ...(request.qaLayers !== undefined && { qa: qa() }),
      });
    }
    case 'buildFromTemplate': {
      const options = request.args[0] as Omit<Parameters<typeof agent.buildFromTemplate>[0], 'qa'>;
      return agent.buildFromTemplate({ ...options, qa: qa() });
    }
    case 'checkShipped': {
      const [distDir, manifest] = request.args as Parameters<typeof agent.checkShipped>;
      // Chromium, then Safari (WebKit) at iPhone and iPad sizes when WebKit is installed.
      return agent.checkShipped(distDir, manifest);
    }
    case 'priority': {
      const { getPriority } = await import('node:os');
      return getPriority();
    }
  }
}

// The web server went away: nothing is waiting for this build any more.
process.on('disconnect', () => process.exit(1));
let started = false;
process.on('message', (message: WorkerRequest | WorkerArt) => {
  if ('type' in message) {
    if (message.type === 'art') artArrived(message.value);
    return;
  }
  if (started) return;
  started = true;
  const request = message;
  void run(request).then(
    async (value) => {
      await send({ type: 'done', value });
      process.exit(0);
    },
    async (error: unknown) => {
      const e = error instanceof Error ? error : new Error(String(error));
      await send({ type: 'error', message: e.message, ...(e.stack && { stack: e.stack }) });
      process.exit(1);
    },
  );
});
