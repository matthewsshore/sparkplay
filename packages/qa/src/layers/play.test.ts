import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { loadManifest } from '@sparkplay/sdk/headless';
import { copyGame, editFile, removeCopies } from '../mutation/workspace.js';
import type { QaContext } from './layer.js';
import { fuzz, playBots } from './play.js';
import { openGame } from '../browser-session.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser.close();
  removeCopies();
});

function context(gameDir: string, budgetSeconds = 20): QaContext {
  return {
    gameDir,
    gameId: 'test',
    workDir: mkdtempSync(join(tmpdir(), 'qa-play-')),
    manifest: loadManifest(JSON.parse(readFileSync(join(gameDir, 'src', 'manifest.json'), 'utf8'))),
    metrics: { fps: 0, bundleKb: 0 },
    budgetSeconds,
  };
}

describe('play layer (generic bots)', { timeout: 120_000 }, () => {
  it('plays a good game without failures and records the runs', async () => {
    const ctx = context(copyGame('bunny-garden-dash'), 40);
    expect(await playBots(ctx, browser)).toEqual([]);
    expect(ctx.botRuns).toHaveLength(2);
    expect(ctx.botRuns![0]).toMatchObject({ style: 'top-down', status: 'won' });
    expect(ctx.botRuns![0]!.collected).toBeGreaterThanOrEqual(20); // Carrots, plus the clover.
  });

  it('passes a sneak peek whose scenarios expect a win (winning the level ends the peek)', async () => {
    const dir = copyGame('fox-forest');
    editFile(dir, 'src/main.ts', (s) => s.replace('createGame({', 'createGame({ sneakPeek: {},'));
    expect(await playBots(context(dir, 20), browser)).toEqual([]);
  });

  it('flags entities spawning out of control, with a replay file', async () => {
    const dir = copyGame('dragon-star-dash');
    editFile(dir, 'src/scripts.ts', (s) =>
      s.replace(
        'export const scripts: Record<string, ScriptFn> = {',
        "export const scripts: Record<string, ScriptFn> = {\n  flood: (context) => {\n    for (let i = 0; i < 20; i++) context.spawn('rainbow', 360, 640);\n  },",
      ),
    );
    editFile(dir, 'src/manifest.json', (s) =>
      s.replace('"hooks": [', '"hooks": [\n    { "on": "update", "script": "flood" },'),
    );
    const failures = await playBots(context(dir), browser);
    const flood = failures.find((f) => f.message.includes('spawns out of control'));
    expect(flood).toMatchObject({ severity: 'major', layer: 'play' });
    expect(existsSync(flood!.replay!.inputLog)).toBe(true);
  });

  it("flags a player the bot can't move", async () => {
    const dir = copyGame('bunny-garden-dash');
    editFile(dir, 'src/manifest.json', (s) => {
      const m = JSON.parse(s) as { entities: Record<string, { behaviors: { speed?: number }[] }> };
      m.entities.bunny!.behaviors[0]!.speed = 0;
      return JSON.stringify(m);
    });
    const failures = await playBots(context(dir, 10), browser);
    expect(failures.map((f) => f.message)).toContainEqual(
      expect.stringMatching(/couldn't move the player/),
    );
  });

  it('fuzzing finds a crash that needs an odd input, and saves a replay', async () => {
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
    const ctx = context(dir);
    const session = await openGame(ctx, browser);
    try {
      const failures = await fuzz(ctx, session.page, 20);
      const crash = failures.find((f) => f.message.includes('odd combo'));
      expect(crash).toMatchObject({ layer: 'play', suspectedArea: 'src/scripts.ts (oddCombo)' });
      const replay = JSON.parse(readFileSync(crash!.replay!.inputLog, 'utf8')) as {
        seed: number;
        inputLog: { actions: string[] }[];
      };
      expect(replay.seed).toBe(crash!.replay!.seed);
      expect(
        replay.inputLog.some((e) => e.actions.includes('down') && e.actions.includes('left')),
      ).toBe(true);
    } finally {
      await session.close();
    }
  });
});
