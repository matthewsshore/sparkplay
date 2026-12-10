import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { loadManifest } from '@sparkplay/sdk/headless';
import type { GameManifest, PromiseCheck } from '@sparkplay/spec';
import { openGame } from '../browser-session.js';
import { promises as playPromises } from '../layers/play.js';
import type { QaContext } from '../layers/layer.js';
import { copyGame, editFile, removeCopies } from '../mutation/workspace.js';
import {
  firstLevel,
  levelSizes,
  levelsHarder,
  loadPromises,
  outrun,
  promiseRunInput,
  savePromises,
  type CheckedPromise,
} from './promises.js';
import { runPromise, type PromiseRunResult } from './run-promise.js';

const repo = join(import.meta.dirname, '../../../..');
const manifestOf = (game: string): GameManifest =>
  loadManifest(
    JSON.parse(readFileSync(join(repo, 'games/reference', game, 'src/manifest.json'), 'utf8')),
  );

/**
 * Dragon Star Dash in two levels: level 1 has no storm clouds and is won with 5 stars; level 2
 * is the original. Like a kid's game whose dangers come in level 2.
 */
function twoLevels(manifestJson: string): string {
  const m = JSON.parse(manifestJson) as {
    scenes: { id: string; spawns: { entity: string }[]; win?: unknown }[];
  };
  const original = m.scenes[0]!;
  const first = {
    ...original,
    id: 'warm-up',
    spawns: original.spawns.filter((s) => s.entity !== 'storm-cloud'),
    win: { type: 'collect', entity: 'star', count: 5 },
  };
  m.scenes = [first, original];
  return JSON.stringify(m, null, 2);
}

describe('promise files', () => {
  it('keeps only promises with a check, and reads them back', () => {
    const dir = mkdtempSync(join(tmpdir(), 'promises-'));
    const saved = savePromises(dir, [
      { text: 'Collecting 20 stars wins.', check: { type: 'win' } },
      { text: 'The dragon looks friendly.' },
    ]);
    expect(saved).toEqual([{ text: 'Collecting 20 stars wins.', check: { type: 'win' } }]);
    expect(loadPromises(dir)).toEqual({ promises: saved });
    savePromises(dir, []);
    expect(loadPromises(dir)).toEqual({ promises: [] });
    writeFileSync(join(dir, 'promises.json'), '[{"text":"x","check":{"type":"fly"}}]');
    expect(loadPromises(dir).error).toBeTruthy();
  });

  it("builds what the page needs from the game's manifest", () => {
    const m = manifestOf('cat-vs-broccoli');
    const all: CheckedPromise[] = [
      { text: 'Broccoli chases you.', check: { type: 'follows', thing: 'broccoli' } },
      { text: 'Losing 3 lives ends it.', check: { type: 'lose-all-lives' } },
    ];
    expect(promiseRunInput(all[0]!, m, all)).toMatchObject({
      sideView: false,
      awayPx: 300,
      hurts: ['broccoli'],
    });
    expect(promiseRunInput({ text: 'w', check: { type: 'win' } }, m)).toBeUndefined();
    expect(promiseRunInput(all[0]!, manifestOf('fox-forest'))?.sideView).toBe(true);
  });

  it('knows the level a thing first appears in', () => {
    const raw = readFileSync(
      join(repo, 'games/reference/dragon-star-dash/src/manifest.json'),
      'utf8',
    );
    const m = loadManifest(JSON.parse(twoLevels(raw)));
    expect(firstLevel(m, 'storm-cloud')).toBe(1);
    expect(firstLevel(m, 'star')).toBe(0);
    // Losing every life starts where the first thing that costs one is.
    const loseAll: CheckedPromise = { text: 'l', check: { type: 'lose-all-lives' } };
    expect(promiseRunInput(loseAll, m)).toMatchObject({ level: 1, hurts: ['storm-cloud'] });
    // Not placed by any level (a script makes it): counted from the first.
    expect(firstLevel(m, 'rainbow')).toBe(0);
    expect(firstLevel(manifestOf('dragon-star-dash'), 'storm-cloud')).toBe(0);
  });
});

describe('outrun', () => {
  it("reads the hero's and the thing's speeds from the manifest", () => {
    const m = manifestOf('cat-vs-broccoli');
    // The cat walks at 280, the broccoli chases at 110.
    expect(outrun(m, 'broccoli')).toMatchObject({ pass: true });
    expect(outrun(m, 'broccoli').message).toMatch(/280.*chases at 110/);
    const fast = structuredClone(m);
    fast.entities['broccoli']!.behaviors = [{ type: 'chase', speed: 300 }] as never;
    expect(outrun(fast, 'broccoli')).toMatchObject({ pass: false });
    // The SDK's default when the manifest leaves a speed out (a chaser's is 120).
    const defaults = structuredClone(m);
    defaults.entities['broccoli']!.behaviors = [{ type: 'chase' }] as never;
    expect(outrun(defaults, 'broccoli').message).toMatch(/chases at 120/);
    // Patrols count too; a thing the game doesn't have can't be tried.
    expect(outrun(manifestOf('fox-forest'), 'slime')).toMatchObject({ pass: true });
    expect(outrun(m, 'dragon')).toMatchObject({ pass: null });
    // Moved only by scripts (no chase or patrol): its speed can't be read, so no pass.
    const scripted = structuredClone(m);
    scripted.entities['broccoli']!.behaviors = [{ type: 'hazard', effect: 'lose-life' }] as never;
    expect(outrun(scripted, 'broccoli')).toMatchObject({ pass: null });
  });
});

describe('levels-harder', () => {
  const twoLevels = (second: (scene: GameManifest['scenes'][number]) => void): GameManifest => {
    const m = structuredClone(manifestOf('dragon-star-dash'));
    const next = structuredClone(m.scenes[0]!);
    next.id = 'level-2';
    second(next);
    m.scenes.push(next);
    return m;
  };

  it('passes when a later level asks more in any way, and fails when it asks no more', () => {
    expect(levelsHarder(manifestOf('dragon-star-dash')).pass).toBe(false);
    const same = twoLevels(() => {});
    expect(levelsHarder(same)).toMatchObject({ pass: false });
    expect(levelsHarder(same).message).toMatch(/Level 2 asks no more than level 1/);
    const harder = twoLevels((s) => {
      s.spawns.push({ place: 'scatter', entity: 'storm-cloud', count: 3 });
    });
    expect(levelSizes(harder)[1]!.dangers).toBe(levelSizes(harder)[0]!.dangers + 3);
    expect(levelsHarder(harder).pass).toBe(true);
    const bigger = twoLevels((s) => {
      s.win = { type: 'collect', entity: 'star', count: 80 };
    });
    expect(levelsHarder(bigger).pass).toBe(true);
  });
});

describe('promises played in the game', { timeout: 180_000 }, () => {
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
    workDir: mkdtempSync(join(tmpdir(), 'qa-promises-')),
    manifest: loadManifest(JSON.parse(readFileSync(join(gameDir, 'src', 'manifest.json'), 'utf8'))),
    metrics: { fps: 0, bundleKb: 0 },
    budgetSeconds: 20,
  });

  /** Plays each promise on one copy of a game. */
  async function play(gameDir: string, checks: PromiseCheck[]): Promise<PromiseRunResult[]> {
    const ctx = context(gameDir);
    const session = await openGame(ctx, browser);
    try {
      const all = checks.map((check) => ({ text: check.type, check }));
      const results: PromiseRunResult[] = [];
      for (const promise of all) {
        const input = promiseRunInput(promise, ctx.manifest!, all)!;
        results.push(await session.page.evaluate(runPromise, input));
      }
      return results;
    } finally {
      await session.close();
    }
  }

  it('keeps the promises a working game keeps, and catches the ones it breaks', async () => {
    const [collect, wrongPoints, hurts, slowed, pushed, loseAll] = await play(
      copyGame('dragon-star-dash'),
      [
        { type: 'collect', thing: 'star', points: 1 },
        { type: 'collect', thing: 'star', points: 2 },
        { type: 'touch', thing: 'storm-cloud', effect: 'lose-life' },
        { type: 'touch', thing: 'storm-cloud', effect: 'slowed' },
        { type: 'touch', thing: 'storm-cloud', effect: 'pushed' },
        { type: 'lose-all-lives' },
      ],
    );
    expect(collect).toMatchObject({ pass: true });
    expect(wrongPoints).toMatchObject({ pass: false });
    expect(wrongPoints!.message).toMatch(/added 1 to the score, not 2/);
    expect(hurts).toMatchObject({ pass: true });
    // A storm cloud hurts and pushes the dragon back (knockback), but doesn't slow it.
    expect(slowed).toMatchObject({ pass: false });
    expect(pushed).toMatchObject({ pass: true });
    expect(loseAll).toMatchObject({ pass: true });
    expect(loseAll!.inputLog.length).toBeGreaterThan(0);
  });

  it('a danger that stopped hurting fails "costs a life", with its sentence', async () => {
    const dir = copyGame('dragon-star-dash');
    editFile(dir, 'src/manifest.json', (s) => s.replace(/\{\s*"type": "hazard",[^}]*\},/, ''));
    const ctx = context(dir);
    expect(JSON.stringify(ctx.manifest!.entities['storm-cloud'])).not.toContain('hazard');
    savePromises(dir, [
      {
        text: 'Touching a storm cloud costs a life.',
        check: { type: 'touch', thing: 'storm-cloud', effect: 'lose-life' },
      },
      { text: 'Stars are collected.', check: { type: 'collect', thing: 'star' } },
      { text: 'A moon is collected.', check: { type: 'collect', thing: 'moon' } },
    ]);
    const session = await openGame(ctx, browser);
    try {
      const failures = await playPromises(ctx, session.page, undefined);
      expect(failures).toHaveLength(1);
      expect(failures[0]).toMatchObject({ severity: 'major', layer: 'play' });
      expect(failures[0]!.message).toMatch(
        /promised "Touching a storm cloud costs a life\.", but the hero touched a storm-cloud/,
      );
      expect(failures[0]!.replay?.inputLog).toBeTruthy();
      // The moon never appears: noted as couldn't check, never a failure.
      const noted = JSON.parse(readFileSync(join(ctx.workDir, 'promises.json'), 'utf8')) as {
        pass: boolean | null;
      }[];
      expect(noted.map((r) => r.pass)).toEqual([false, true, null]);
    } finally {
      await session.close();
    }
  });

  it('stomping and following: kept, then broken', async () => {
    const [stomp] = await play(copyGame('fox-forest'), [{ type: 'stomp', thing: 'slime' }]);
    expect(stomp).toMatchObject({ pass: true });
    const noStomp = copyGame('fox-forest');
    editFile(noStomp, 'src/manifest.json', (s) => s.replace('"by": ["stomp"]', '"by": ["shot"]'));
    const [broken] = await play(noStomp, [{ type: 'stomp', thing: 'slime' }]);
    expect(broken).toMatchObject({ pass: false });

    // A wall can't be stood on, so how it pushes or slows can't be tried: not a failure.
    const [wall] = await play(copyGame('fox-forest'), [
      { type: 'touch', thing: 'dirt', effect: 'pushed' },
    ]);
    expect(wall).toMatchObject({ pass: null });
    expect(wall!.message).toMatch(/solid/);

    const [follows] = await play(copyGame('cat-vs-broccoli'), [
      { type: 'follows', thing: 'broccoli' },
    ]);
    expect(follows).toMatchObject({ pass: true });
    const [still] = await play(copyGame('dragon-star-dash'), [{ type: 'follows', thing: 'star' }]);
    expect(still).toMatchObject({ pass: false });
  });

  it('tries a thing that only comes in level 2 there: kept, then broken', async () => {
    const dir = copyGame('dragon-star-dash');
    editFile(dir, 'src/manifest.json', twoLevels);
    savePromises(dir, [
      {
        text: 'Touching a storm cloud costs a life.',
        check: { type: 'touch', thing: 'storm-cloud', effect: 'lose-life' },
      },
      { text: 'Losing every life ends the game.', check: { type: 'lose-all-lives' } },
    ]);
    const ctx = context(dir);
    let session = await openGame(ctx, browser);
    try {
      expect(await playPromises(ctx, session.page, undefined)).toEqual([]);
      const noted = JSON.parse(readFileSync(join(ctx.workDir, 'promises.json'), 'utf8')) as {
        pass: boolean | null;
        message: string;
      }[];
      expect(noted.map((r) => r.pass)).toEqual([true, true]);
    } finally {
      await session.close();
    }

    // The level-2 storm cloud stops hurting: caught there, with its sentence.
    editFile(dir, 'src/manifest.json', (s) => s.replace(/\{\s*"type": "hazard",[^}]*\},/g, ''));
    const broken = context(dir);
    session = await openGame(broken, browser);
    try {
      const failures = await playPromises(broken, session.page, undefined);
      expect(failures).toHaveLength(1);
      expect(failures[0]!.message).toMatch(/promised "Touching a storm cloud costs a life\."/);
    } finally {
      await session.close();
    }
  });

  it('a danger that blinks off and back still gets touched for a full second', async () => {
    // Storm clouds that go away for 1.5 s at a time and come back where they were, like a kid's game's
    // zappy panels: the check waits for them instead of calling a vanished cloud harmless.
    const dir = copyGame('dragon-star-dash');
    editFile(dir, 'src/manifest.json', (s) =>
      s.replace('"hooks": [', '"hooks": [\n    { "on": "start", "script": "blinkClouds" },'),
    );
    editFile(dir, 'src/scripts.ts', (s) =>
      s.replace(
        'export const scripts: Record<string, ScriptFn> = {',
        `export const scripts: Record<string, ScriptFn> = {
  blinkClouds: (context) => {
    let spots: { x: number; y: number }[] = [];
    context.timers.every(1.5, (c) => {
      const clouds = c.entities('storm-cloud');
      if (clouds.length > 0) {
        spots = clouds.map((cloud) => ({ x: cloud.x, y: cloud.y }));
        for (const cloud of clouds) c.despawn(cloud.id);
      } else for (const p of spots) c.spawn('storm-cloud', p.x, p.y);
    });
  },`,
      ),
    );
    const [hurts, loseAll] = await play(dir, [
      { type: 'touch', thing: 'storm-cloud', effect: 'lose-life' },
      { type: 'lose-all-lives' },
    ]);
    expect(hurts).toMatchObject({ pass: true });
    expect(loseAll).toMatchObject({ pass: true });
  });
});
