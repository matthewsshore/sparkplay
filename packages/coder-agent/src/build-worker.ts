/**
 * The build worker's own process (`worker.ts` starts it): runs one build-loop call (a build, an
 * edit, the template rescue or the shipped check) away from the web server, at a lower CPU
 * priority, and answers over IPC. The model is made here from its description, since a model
 * client can't cross processes.
 */
import type { ModelClient } from '@sparkplay/model';
import type { AttemptLog } from './build-loop.js';
import type { WorkerModel, WorkerReply, WorkerRequest } from './worker.js';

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
      // Not in Safari yet: WebKit blocks 3D games' model files in the app's sandboxed frame (the
      // lockdown CSP's connect-src 'self'; TASKS.md, Safari), so it would fail every 3D build.
      return agent.checkShipped(distDir, manifest, { webkit: false });
    }
    case 'priority': {
      const { getPriority } = await import('node:os');
      return getPriority();
    }
  }
}

// The web server went away: nothing is waiting for this build any more.
process.on('disconnect', () => process.exit(1));
process.once('message', (request: WorkerRequest) => {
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
