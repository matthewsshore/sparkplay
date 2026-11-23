/**
 * Starts the built web app (`next start`) on a free port with a throwaway database and bundle
 * store, the fake builder and the dev Pixel model. Games are served from 127.0.0.1 while the app
 * runs on localhost, so they load from a separate origin like in production.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const APP = join(import.meta.dirname, '..');

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, () => {
      const address = server.address();
      server.close(() =>
        typeof address === 'object' && address
          ? resolve(address.port)
          : reject(new Error('no port')),
      );
    });
  });
}

export interface AppServer {
  url: string;
  stop(): Promise<void>;
}

export async function startApp(): Promise<AppServer> {
  if (!existsSync(join(APP, '.next', 'BUILD_ID')))
    throw new Error('Build the app first: pnpm build');
  const port = await freePort();
  const data = mkdtempSync(join(tmpdir(), 'sparkplay-e2e-'));
  const child: ChildProcess = spawn(
    process.execPath,
    [join(APP, 'node_modules/next/dist/bin/next'), 'start', '-p', String(port)],
    {
      cwd: APP,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
        SPARKPLAY_DEV_AUTH: '1',
        SPARKPLAY_DB_DIR: join(data, 'db'),
        SPARKPLAY_BUNDLES_DIR: join(data, 'bundles'),
        SPARKPLAY_WORLD_PICTURES_DIR: join(data, 'world-pictures'),
        SPARKPLAY_AGENTS_OUT: join(data, 'agents'),
        SPARKPLAY_GAME_ORIGIN: `http://127.0.0.1:${port}`,
        SPARKPLAY_ADMIN_EMAILS: 'admin@example.test',
        SPARKPLAY_BUILDER: 'fake',
        SPARKPLAY_PIXEL: 'dev',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let output = '';
  child.stdout?.on('data', (d: Buffer) => (output += d.toString()));
  child.stderr?.on('data', (d: Buffer) => (output += d.toString()));
  const url = `http://localhost:${port}`;
  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      if ((await fetch(url)).ok) break;
    } catch {
      // not up yet
    }
    if (child.exitCode !== null || Date.now() > deadline) {
      child.kill();
      throw new Error(`The app did not start:\n${output}`);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return {
    url,
    async stop() {
      child.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 300));
      rmSync(data, { recursive: true, force: true });
    },
  };
}
