/**
 * Builds never freeze taps (TASKS: Speed). The real builder runs a whole launch (coder, sandboxed
 * QA with its type check and lint, the production build and the shipped check) with a fake model,
 * while this process, standing in for the web server, answers a "tap" every 50 ms. The build runs
 * in the coder agent's build worker at a lower CPU priority, so every tap answers at once.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { afterAll, describe, expect, it } from 'vitest';
import { GameSpecSchema } from '@sparkplay/spec';
import type { BuildProgress } from '../src/builds/builder';
import { realBuilder } from '../src/builds/real';
import { APP } from './server';

const REPO = join(APP, '..', '..');
/** The server's freeze line (`[perf]` logs a stall over 200 ms). */
const FREEZE_MS = 200;

const spec = GameSpecSchema.parse(
  JSON.parse(readFileSync(join(REPO, 'packages/spec/examples/dragon-star-dash.json'), 'utf8')),
);
const cleanup: string[] = [];
afterAll(() => {
  for (const dir of cleanup) rmSync(dir, { recursive: true, force: true });
});

/** A stand-in for the web server's journey tap: answers on this process's one thread. */
async function tapServer(): Promise<{ server: Server; url: string }> {
  const server = createServer((_req, res) => res.end('{"step":"hero"}'));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (!address || typeof address !== 'object') throw new Error('no port');
  return { server, url: `http://127.0.0.1:${address.port}/tap` };
}

describe('builds never freeze taps', () => {
  it('answers every tap at once while a launch is built and checked', async () => {
    const workDir = mkdtempSync(join(tmpdir(), 'sparkplay-build-'));
    const id = `web-${basename(workDir).replace(/^sparkplay-build-/, '')}`.toLowerCase();
    cleanup.push(
      workDir,
      join(REPO, 'games/generated', id),
      join(REPO, 'games/generated/.builds', id),
    );
    const builder = realBuilder({
      repoRoot: REPO,
      workerModel: {
        module: join(REPO, 'packages/coder-agent/test-fixtures/fake-models.mjs'),
        name: 'goodModel',
      },
    });
    const { server, url } = await tapServer();
    const stages: BuildProgress['stage'][] = [];
    const taps: number[] = [];
    let building = true;
    const tapping = (async () => {
      while (building) {
        const start = performance.now();
        await (await fetch(url)).text();
        taps.push(performance.now() - start);
        await new Promise((r) => setTimeout(r, 50));
      }
    })();
    const delay = monitorEventLoopDelay({ resolution: 10 });
    delay.enable();
    const started = performance.now();
    const output = await builder
      .build({
        kind: 'launch',
        spec,
        workDir,
        onProgress: (p) => stages.push(p.stage),
      })
      .finally(() => {
        building = false;
      });
    const seconds = (performance.now() - started) / 1000;
    delay.disable();
    await tapping;
    server.close();

    // A full launch was built and checked: QA ran (its static check first) and passed.
    expect(output.error).toBeUndefined();
    expect(output.ok).toBe(true);
    const report = output.qaReport as { pass: boolean; layers: { layer: string }[] };
    expect(report.pass).toBe(true);
    expect(report.layers.map((l) => l.layer)).toContain('static');
    expect(stages).toContain('testing');
    expect(stages).toContain('packing');

    // Taps kept answering the whole time.
    const slowest = Math.max(...taps);
    const stall = delay.max / 1e6;
    console.log(
      `build ${seconds.toFixed(1)} s, ${taps.length} taps, slowest ${slowest.toFixed(0)} ms, longest stall ${stall.toFixed(0)} ms`,
    );
    expect(taps.length).toBeGreaterThan(seconds * 5);
    expect(slowest).toBeLessThan(FREEZE_MS);
    expect(stall).toBeLessThan(FREEZE_MS);
  });
});
