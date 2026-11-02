import { readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { loadManifest } from '@sparkplay/sdk/headless';
import type { QaContext } from './layers/layer.js';
import { playBots } from './layers/play.js';
import { gameDirOf, replayReport, reproduces } from './replay.js';
import type { QaReport } from './report.js';
import { copyGame, editFile, removeCopies } from './mutation/workspace.js';

afterAll(removeCopies);

describe('replay helpers', () => {
  it('finds the game folder from a replay file path', () => {
    expect(gameDirOf(`${sep}games${sep}x${sep}.qa${sep}replays${sep}fuzz-0.json`)).toBe(
      `${sep}games${sep}x`,
    );
    expect(gameDirOf('/elsewhere/file.json')).toBeUndefined();
  });

  it('decides whether a replay shows the same problem', () => {
    const failure = (message: string) => ({
      layer: 'play' as const,
      severity: 'major' as const,
      message,
      suspectedArea: 'x',
    });
    const run = (errors: string[], maxEntities = 0, badPosition: string | null = null) => ({
      errors,
      final: { step: 1, status: 'playing', score: 0, lives: null, entities: 0 },
      maxEntities,
      badPosition,
    });
    const crash = failure(
      'Error under random input: Sparkplay error in script "a" at step 9 (seed 1): boom (3 times)',
    );
    expect(reproduces(crash, run(['Sparkplay error in script "a" at step 4 (seed 1): boom']))).toBe(
      true,
    );
    expect(reproduces(crash, run([]))).toBe(false);
    expect(
      reproduces(failure('2000 entities at once: something spawns out of control.'), run([], 2000)),
    ).toBe(true);
    expect(
      reproduces(
        failure('The player ended up at an impossible position (NaN, 0).'),
        run([], 0, '(NaN, 0)'),
      ),
    ).toBe(true);
  });
});

describe('replayReport', { timeout: 180_000 }, () => {
  it('reproduces a crash found by fuzzing, from the report alone', async () => {
    const dir = copyGame('dragon-star-dash');
    editFile(dir, 'src/scripts.ts', (s) =>
      s.replace(
        'export const scripts: Record<string, ScriptFn> = {',
        "export const scripts: Record<string, ScriptFn> = {\n  oddCombo: (context) => {\n    if (context.input.isDown('down') && context.input.isDown('left')) throw new Error('odd combo');\n  },",
      ),
    );
    editFile(dir, 'src/manifest.json', (s) =>
      s.replace('"hooks": [', '"hooks": [\n    { "on": "update", "script": "oddCombo" },'),
    );
    const context: QaContext = {
      gameDir: dir,
      gameId: 'broken',
      workDir: join(dir, '.qa'),
      manifest: loadManifest(JSON.parse(readFileSync(join(dir, 'src', 'manifest.json'), 'utf8'))),
      metrics: { fps: 0, bundleKb: 0 },
      budgetSeconds: 20,
    };
    const failures = await playBots(context);
    const report: QaReport = {
      gameId: 'broken',
      version: 1,
      pass: false,
      failures,
      metrics: { fps: 0, bundleKb: 0, durationMs: 0 },
      layers: [],
    };
    expect(failures.some((f) => f.message.includes('odd combo'))).toBe(true);
    const results = await replayReport(report);
    const crash = results.find((r) => r.failure.includes('odd combo'))!;
    expect(crash.reproduced).toBe(true);
    expect(crash.errors.join('\n')).toMatch(/odd combo/);
  });
});
