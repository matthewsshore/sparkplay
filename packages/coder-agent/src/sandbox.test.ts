import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { repoRoot } from './manual.js';
import { runQaInSandbox } from './run-qa.js';
import { NetnsSandbox, ProcessSandbox, sandboxEnv } from './sandbox.js';

const node = process.execPath;
const hasNetns = NetnsSandbox.available();

describe('sandboxEnv', () => {
  it('passes only safe variables, never keys or tokens', () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test-not-real';
    process.env.GITHUB_TOKEN = 'ghp-not-real';
    try {
      const env = sandboxEnv({ GAME_ID: 'x' });
      expect(env.ANTHROPIC_API_KEY).toBeUndefined();
      expect(env.GITHUB_TOKEN).toBeUndefined();
      expect(env.GAME_ID).toBe('x');
      expect(env.PATH).toBe(process.env.PATH);
    } finally {
      delete process.env.ANTHROPIC_API_KEY;
      delete process.env.GITHUB_TOKEN;
    }
  });

  it('refuses secret-looking extras', () => {
    expect(() => sandboxEnv({ MY_API_KEY: 'x' })).toThrow(/Refusing/);
  });
});

describe('ProcessSandbox', () => {
  it('runs a command and kills it at the time limit', async () => {
    const box = new ProcessSandbox();
    const ok = await box.run([node, '-e', 'console.log("hi")'], { cwd: '.', timeoutMs: 10_000 });
    expect(ok).toMatchObject({ code: 0, timedOut: false });
    expect(ok.stdout.trim()).toBe('hi');
    const slow = await box.run([node, '-e', 'setInterval(() => {}, 1000)'], {
      cwd: '.',
      timeoutMs: 300,
    });
    expect(slow.timedOut).toBe(true);
  });
});

describe.skipIf(!hasNetns)('NetnsSandbox', () => {
  const box = hasNetns ? new NetnsSandbox() : undefined;

  it('blocks the internet', async () => {
    const script = `require('node:net').connect(443, '1.1.1.1')
      .on('connect', () => { console.log('connected'); process.exit(0); })
      .on('error', (e) => { console.log('blocked ' + e.code); process.exit(3); });`;
    const result = await box!.run([node, '-e', script], { cwd: '.', timeoutMs: 15_000 });
    expect(result.stdout).toMatch(/blocked/);
    expect(result.code).toBe(3);
  });

  it('allows loopback (QA serves the game to its own browser)', async () => {
    const script = `const net = require('node:net');
      const server = net.createServer((s) => s.end('ok')).listen(0, '127.0.0.1', () => {
        net.connect(server.address().port, '127.0.0.1').on('data', (d) => {
          console.log(String(d)); process.exit(0);
        });
      });`;
    const result = await box!.run([node, '-e', script], { cwd: '.', timeoutMs: 15_000 });
    expect(result).toMatchObject({ code: 0, timedOut: false });
    expect(result.stdout.trim()).toBe('ok');
  });

  it('does not see secrets from the parent environment', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test-not-real';
    try {
      const result = await box!.run(
        [node, '-e', 'console.log(process.env.ANTHROPIC_API_KEY ?? "none")'],
        { cwd: '.', timeoutMs: 15_000 },
      );
      expect(result.stdout.trim()).toBe('none');
    } finally {
      delete process.env.ANTHROPIC_API_KEY;
    }
  });
});

describe.skipIf(!hasNetns || !existsSync(join(repoRoot, 'packages/qa/dist/cli.js')))(
  'runQaInSandbox',
  () => {
    it(
      'builds and smoke-tests a reference game with no network',
      { timeout: 180_000 },
      async () => {
        const result = await runQaInSandbox(join(repoRoot, 'games/reference/fox-forest'), {
          sandbox: new NetnsSandbox(),
          layers: ['static', 'smoke'],
          workDir: mkdtempSync(join(tmpdir(), 'qa-sandbox-')),
          timeoutMs: 170_000,
        });
        expect(result.problem).toBeUndefined();
        // Minor notes (low fps on a busy machine) are fine.
        expect(result.report?.failures.filter((f) => f.severity !== 'minor')).toEqual([]);
        expect(result.report?.pass).toBe(true);
      },
    );
  },
);
