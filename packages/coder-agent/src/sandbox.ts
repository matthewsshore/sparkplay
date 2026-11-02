/**
 * Sandboxes for running the coder's output (building it and QA-ing it): no internet, no
 * secrets, a time limit. Phase 0 uses Linux network namespaces (`unshare -rn`, no root needed);
 * a hosted provider replaces it later (see PLANNING.md, decisions log).
 */
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface SandboxResult {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export interface SandboxRunOptions {
  cwd: string;
  timeoutMs: number;
  /** Extra environment variables (never secrets). */
  env?: Record<string, string>;
}

export interface Sandbox {
  readonly name: string;
  /** True when the sandbox really cuts off the network. */
  readonly isolated: boolean;
  run(command: readonly string[], options: SandboxRunOptions): Promise<SandboxResult>;
}

/** Only these variables pass into a sandbox; API keys and tokens never do. */
const SAFE_ENV = [
  'PATH',
  'HOME',
  'LANG',
  'TERM',
  'TMPDIR',
  'PLAYWRIGHT_BROWSERS_PATH',
  'NODE_OPTIONS',
];

export function sandboxEnv(extra: Record<string, string> = {}): Record<string, string> {
  const env: Record<string, string> = {};
  for (const key of SAFE_ENV) {
    const value = process.env[key];
    if (value !== undefined) env[key] = value;
  }
  for (const [key, value] of Object.entries(extra)) {
    if (/key|token|secret|password|auth/i.test(key))
      throw new Error(`Refusing to pass ${key} into a sandbox.`);
    env[key] = value;
  }
  return env;
}

function runProcess(
  bin: string,
  args: readonly string[],
  options: SandboxRunOptions,
): Promise<SandboxResult> {
  return new Promise((done) => {
    const child = spawn(bin, args, {
      cwd: options.cwd,
      // Next.js's types require NODE_ENV when the web app type-checks this file; the cast is
      // only needed there.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
      env: sandboxEnv(options.env) as NodeJS.ProcessEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    child.stdout.on('data', (d: Buffer) => (stdout += d.toString()));
    child.stderr.on('data', (d: Buffer) => (stderr += d.toString()));
    const timer = setTimeout(() => {
      timedOut = true;
      // Kill the whole process group (browsers, builds).
      try {
        process.kill(-child.pid!, 'SIGKILL');
      } catch {
        child.kill('SIGKILL');
      }
    }, options.timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      done({ code, stdout, stderr, timedOut });
    });
  });
}

/** Brings the loopback interface up inside a fresh network namespace (no `ip` tool needed). */
const LOOPBACK_UP = `import fcntl, socket, struct
SIOCGIFFLAGS, SIOCSIFFLAGS, IFF_UP = 0x8913, 0x8914, 0x1
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
ifr = struct.pack('16sH', b'lo', 0)
flags = struct.unpack('16sH', fcntl.ioctl(s, SIOCGIFFLAGS, ifr))[1]
fcntl.ioctl(s, SIOCSIFFLAGS, struct.pack('16sH', b'lo', flags | IFF_UP))
`;

/** No network at all except loopback (so QA can serve the game to its own browser). */
export class NetnsSandbox implements Sandbox {
  readonly name = 'netns';
  readonly isolated = true;
  private readonly script: string;

  constructor() {
    this.script = join(tmpdir(), `sparkplay-lo-up-${process.pid}.py`);
    writeFileSync(this.script, LOOPBACK_UP);
  }

  static available(): boolean {
    return spawnSync('unshare', ['-rn', 'python3', '-c', 'pass']).status === 0;
  }

  run(command: readonly string[], options: SandboxRunOptions): Promise<SandboxResult> {
    return runProcess(
      'unshare',
      ['-rn', 'sh', '-c', 'python3 -I "$0" && exec "$@"', this.script, ...command],
      options,
    );
  }
}

/** Fallback where namespaces aren't available: same env and time limits, but NOT isolated. */
export class ProcessSandbox implements Sandbox {
  readonly name = 'process (not isolated)';
  readonly isolated = false;

  run(command: readonly string[], options: SandboxRunOptions): Promise<SandboxResult> {
    return runProcess(command[0]!, command.slice(1), options);
  }
}

/** The best sandbox this machine offers. */
export function defaultSandbox(): Sandbox {
  return NetnsSandbox.available() ? new NetnsSandbox() : new ProcessSandbox();
}
