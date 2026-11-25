import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import type { QaContext } from './layer.js';
import { areaOf, groupErrors, pathDifference, smokeTest, whySlow } from './smoke.js';
import { copyGame, editFile, removeCopies } from '../mutation/workspace.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser.close();
  removeCopies();
});

const context = (gameDir: string): QaContext => ({
  gameDir,
  gameId: 'test',
  workDir: mkdtempSync(join(tmpdir(), 'qa-smoke-')),
  metrics: { fps: 0, bundleKb: 0 },
  budgetSeconds: 30,
});

describe('smoke layer', { timeout: 120_000 }, () => {
  it('passes a working game and measures fps', async () => {
    const ctx = context(copyGame('dragon-star-dash'));
    const failures = await smokeTest(ctx, browser);
    // The frame rate depends on machine load (the whole suite runs in parallel), so only the
    // measurement is checked here, not the low-frame-rate threshold.
    expect(failures.filter((f) => !f.message.startsWith('Low frame rate'))).toEqual([]);
    expect(ctx.metrics.fps).toBeGreaterThan(0);
  });

  it('reports errors thrown by scripts, naming the script', async () => {
    const dir = copyGame('dragon-star-dash');
    editFile(dir, 'src/scripts.ts', (s) =>
      s.replace(
        '  sneezeRainbow: (context) => {',
        "  sneezeRainbow: (context) => {\n    if (context.step >= 0) throw new Error('rainbow broke');",
      ),
    );
    // Make the script run: hook it to every update.
    editFile(dir, 'src/manifest.json', (s) =>
      s.replace('"hooks": [', '"hooks": [\n    { "on": "update", "script": "sneezeRainbow" },'),
    );
    const failures = await smokeTest(context(dir), browser);
    expect(failures[0]).toMatchObject({
      severity: 'major',
      suspectedArea: 'src/scripts.ts (sneezeRainbow)',
    });
    expect(failures[0]!.message).toMatch(/rainbow broke \(\d+ times\)$/);
    expect(failures.filter((f) => f.message.includes('rainbow broke'))).toHaveLength(1);
    expect(failures[0]!.screenshots?.[0]).toMatch(/smoke\.png$/);
  });

  it("flags a game that doesn't respond to input", async () => {
    const dir = copyGame('bunny-garden-dash');
    editFile(dir, 'src/manifest.json', (s) => {
      const m = JSON.parse(s) as {
        entities: Record<string, { behaviors: { type: string; speed?: number }[] }>;
      };
      m.entities.bunny!.behaviors[0]!.speed = 0;
      return JSON.stringify(m);
    });
    const failures = await smokeTest(context(dir), browser);
    expect(failures.map((f) => f.message)).toContainEqual(
      expect.stringMatching(/doesn't respond to input/),
    );
  });

  it("is a blocker when the game doesn't start", async () => {
    const dir = copyGame('blank');
    editFile(dir, 'src/main.ts', (s) => `throw new Error('no start');\n${s}`);
    const failures = await smokeTest(context(dir), browser);
    expect(failures[0]).toMatchObject({ severity: 'blocker' });
    expect(failures[0]!.message).toMatch(
      /didn't start within 15 s\. First error: Uncaught: no start/,
    );
  });
});

describe('areaOf', () => {
  it('points at the script named in SDK error reports', () => {
    expect(areaOf('Sparkplay error in script "boom" at step 3 (seed 1): x')).toBe(
      'src/scripts.ts (boom)',
    );
    expect(areaOf('something else')).toBe('runtime');
  });
});

describe('groupErrors', () => {
  it('groups errors that differ only by step and seed', () => {
    expect(
      groupErrors([
        'Sparkplay error in script "a" at step 1 (seed 5): x',
        'Sparkplay error in script "a" at step 2 (seed 5): x',
        'other',
      ]),
    ).toEqual([
      { message: 'Sparkplay error in script "a" at step 1 (seed 5): x', count: 2 },
      { message: 'other', count: 1 },
    ]);
  });
});

describe('pathDifference', () => {
  it('finds a difference anywhere along the path', () => {
    const flat = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
    ];
    const jump = [
      { x: 0, y: 0 },
      { x: 10, y: -40 },
      { x: 20, y: 0 },
    ];
    expect(pathDifference(flat, flat)).toBe(0);
    expect(pathDifference(flat, jump)).toBe(40);
  });
});

describe('why a game falls behind', () => {
  it('blames the drawing only when the game code alone keeps up', () => {
    expect(whySlow({ stepsPerSecond: 60, fps: 3 })).toBe('fine');
    // 3 fps: the loop can't run more than 45 steps a second whatever the code does.
    expect(whySlow({ stepsPerSecond: 44, fps: 3, gameStepsPerSecond: 900 })).toBe('drawing');
    // ...but slow game code is still slow.
    expect(whySlow({ stepsPerSecond: 44, fps: 3, gameStepsPerSecond: 50 })).toBe('game');
    // At a good frame rate, falling behind is the game's fault.
    expect(whySlow({ stepsPerSecond: 30, fps: 30, gameStepsPerSecond: 900 })).toBe('game');
    expect(whySlow({ stepsPerSecond: 30, fps: 2 })).toBe('game');
  });
});
