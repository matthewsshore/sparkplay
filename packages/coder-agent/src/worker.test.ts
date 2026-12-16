import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { GameSpecSchema } from '@sparkplay/spec';
import type { AttemptLog } from './build-loop.js';
import { repoRoot } from './manual.js';
import { BUILD_NICENESS, lowPriority, workerAgent } from './worker.js';

const fixtures = join(repoRoot, 'packages/coder-agent/test-fixtures/fake-models.mjs');
const spec = GameSpecSchema.parse(
  JSON.parse(readFileSync(join(repoRoot, 'packages/spec/examples/dragon-star-dash.json'), 'utf8')),
);
const roots: string[] = [];
afterAll(() => {
  for (const dir of roots) rmSync(dir, { recursive: true, force: true });
});

describe('the build worker', () => {
  it('runs at a lower CPU priority than the web server', async () => {
    const agent = workerAgent();
    const own = (await import('node:os')).getPriority();
    const nice = lowPriority(['true']);
    // Where there is no `nice`, the worker runs as it is.
    expect(await agent.priority()).toBe(
      nice[0] === 'nice' ? Math.min(own + BUILD_NICENESS, 19) : own,
    );
  }, 30_000);

  it('runs the build loop in its own process and reports each attempt', async () => {
    const root = mkdtempSync(join(tmpdir(), 'build-worker-'));
    roots.push(root);
    const agent = workerAgent({ model: { module: fixtures, name: 'badModel' } });
    const attempts: AttemptLog[] = [];
    const result = await agent.buildGameFromSpec({
      spec,
      root,
      id: 'oops',
      maxAttempts: 2,
      system: 'manual',
      specScenarios: false,
      qa: agent.sandboxQaRunner(['static']),
      onAttempt: (log) => attempts.push(log),
    });
    // An invalid manifest never reaches QA: two attempts, both logged here as they happened.
    expect(result.ok).toBe(false);
    expect(result.attempts).toHaveLength(2);
    expect(attempts.map((a) => a.attempt)).toEqual([1, 2]);
    expect(attempts[0]!.coder.ok).toBe(false);
    expect(result.logPath.startsWith(root)).toBe(true);
  }, 60_000);

  it("passes the worker's errors back", async () => {
    const agent = workerAgent({ model: { module: fixtures, name: 'noSuchModel' } });
    await expect(agent.buildGameFromSpec({ spec, root: tmpdir(), id: 'x' })).rejects.toThrow(
      /no function noSuchModel/,
    );
  }, 30_000);

  it('only takes the sandboxed QA', async () => {
    const agent = workerAgent();
    await expect(
      agent.buildGameFromSpec({
        spec,
        qa: () => Promise.resolve({ report: undefined, durationMs: 0 }),
      }),
    ).rejects.toThrow(/sandboxed QA/);
  });
});
