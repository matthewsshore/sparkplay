import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { loadManifest } from '@sparkplay/sdk/headless';
import type { GameManifest } from '@sparkplay/spec';
import { copyGame, editFile, removeCopies } from '../mutation/workspace.js';
import type { QaContext } from './layer.js';
import { openGame } from '../browser-session.js';
import { invisibleEntities, specMatch } from './spec-match.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser.close();
  removeCopies();
});

const manifestOf = (dir: string) =>
  loadManifest(JSON.parse(readFileSync(join(dir, 'src', 'manifest.json'), 'utf8')));
function context(gameDir: string): QaContext {
  return {
    gameDir,
    gameId: 'test',
    workDir: mkdtempSync(join(tmpdir(), 'qa-spec-')),
    manifest: manifestOf(gameDir),
    metrics: { fps: 0, bundleKb: 0 },
    budgetSeconds: 30,
  };
}
const isImage = (slot: { kind: string }) => slot.kind !== 'sfx' && slot.kind !== 'music';
const editManifest = (dir: string, change: (m: GameManifest) => void) =>
  editFile(dir, 'src/manifest.json', (s) => {
    const m = JSON.parse(s) as GameManifest;
    change(m);
    return JSON.stringify(m, null, 2);
  });

describe('invisibleEntities', () => {
  it('needs pictures for what the kid must see, not for helpers like spawners', () => {
    const m = structuredClone(manifestOf(copyGame('dragon-star-dash')));
    expect(invisibleEntities(m)).toEqual([]);
    delete m.entities.dragon!.asset;
    delete m.entities.star!.asset;
    expect(invisibleEntities(m).map((f) => [f.severity, f.message])).toEqual([
      ['blocker', expect.stringMatching(/"dragon" has no picture, so the player is invisible/)],
      ['major', expect.stringMatching(/"star" has no picture/)],
    ]);
  });

  it('needs a picture for a pet that follows the hero', () => {
    const m = structuredClone(manifestOf(copyGame('meadow-3d')));
    expect(invisibleEntities(m)).toEqual([]);
    delete m.entities.bunny!.asset;
    expect(invisibleEntities(m).map((f) => [f.severity, f.message])).toEqual([
      ['major', expect.stringMatching(/"bunny" has no picture/)],
    ]);
  });
});

describe('spec-match layer', { timeout: 120_000 }, () => {
  it('saves checkpoint screenshots of a good game and finds nothing wrong', async () => {
    const ctx = context(copyGame('bunny-garden-dash'));
    const result = await specMatch(ctx, browser);
    expect(result.failures).toEqual([]);
    expect(result.checkpoints.map((c) => c.name)).toEqual(['start', 'playing', 'end']);
    for (const c of result.checkpoints) expect(existsSync(c.file)).toBe(true);
    expect(existsSync(join(ctx.workDir, 'checkpoints.json'))).toBe(true);
    expect(result.checkpoints[0]!.playerContrast).toBeGreaterThan(0.5);
    expect(result.checkpoints[0]!.thingsContrast).toBeGreaterThan(0.5);
  });

  it("saves a 3D game's checkpoints drawn the way a kid's device draws them", async () => {
    // QA's headless browser has no GPU, so the game draws itself at half resolution with no
    // shadows or glow; the judge's frames are drawn with them (benchmark/LOOKS-DROP.md).
    const ctx = context(copyGame('meadow-3d'));
    const session = await openGame(ctx, browser);
    try {
      expect(session.started).toBe(true);
      const shots = await session.page.evaluate(async () => {
        const spark = window.__spark;
        spark.setTimeScale(0);
        spark.restart(1);
        spark.step(30);
        const state = JSON.stringify(spark.getState());
        const fast = await spark.screenshot();
        const full = await spark.screenshot({ full: true });
        return {
          fast,
          full,
          fastAgain: await spark.screenshot(),
          same: JSON.stringify(spark.getState()) === state,
        };
      });
      // A different picture of the same moment...
      expect(shots.full).toMatch(/^data:image\/png/);
      expect(shots.full).not.toBe(shots.fast);
      // ...that changes nothing: the game and QA's own frames are as they were.
      expect(shots.same).toBe(true);
      expect(shots.fastAgain).toBe(shots.fast);
    } finally {
      await session.close();
    }
    const result = await specMatch(context(copyGame('meadow-3d')), browser);
    expect(result.failures).toEqual([]);
    for (const c of result.checkpoints) expect(existsSync(c.file)).toBe(true);
  });

  it('looks for the hero where a 3D side view draws it, not where the 2D camera would', async () => {
    // A low level on a deep, flat-colored ground (knight-castle, 2026-12-21): the 3D view moves in
    // closer, so the hero is drawn well above its world position less the camera, which is ground.
    const dir = copyGame('meadow-3d');
    editFile(dir, 'src/asset-pack.json', (s) => {
      const pack = JSON.parse(s) as Record<string, string>;
      delete pack.dirt;
      return JSON.stringify(pack);
    });
    editManifest(dir, (m) => {
      Object.assign(m.assets.dirt!, { placeholder: { shape: 'rect', color: '#e07a3a' } });
      const scene = m.scenes[0]!;
      const top = 17;
      scene.tiles!.rows = scene.tiles!.rows.map((r, i) => (i >= top ? '#' : '.').repeat(r.length));
      for (const s of scene.spawns) if (s.place === 'at') s.y = top * 64 - 60;
    });
    const result = await specMatch(context(dir), browser);
    // Neither the hero nor (the ground is most of what's on screen) the things.
    expect(result.failures).toEqual([]);
    expect(result.checkpoints[0]!.playerContrast).toBeGreaterThan(0.5);
    expect(result.checkpoints[0]!.thingsContrast).toBeGreaterThan(0.5);
  });

  it('flags things drawn in the background colour', async () => {
    const dir = copyGame('bunny-garden-dash');
    // Shapes only: its pictures would show whatever the placeholders' color.
    editFile(dir, 'src/asset-pack.json', () => '{}');
    editManifest(dir, (m) => {
      for (const slot of Object.values(m.assets))
        if ('placeholder' in slot || isImage(slot))
          Object.assign(slot, { placeholder: { shape: 'rect', color: '#2f6b3a' } });
    });
    const { failures } = await specMatch(context(dir), browser);
    const hidden = failures.find((f) => /things on screen can't be seen/.test(f.message));
    expect(hidden).toMatchObject({ severity: 'major', layer: 'spec-match' });
    expect(hidden!.screenshots!.length).toBeGreaterThan(0);
  });

  it('flags a player that blends into the background', async () => {
    // The night sky and the dragon in the same dark blue; stars and clouds stay visible.
    const dir = copyGame('dragon-star-dash');
    editManifest(dir, (m) => {
      const same = { placeholder: { shape: 'rect', color: '#141433' } };
      for (const [id, slot] of Object.entries(m.assets))
        if (slot.kind === 'background' || id === m.entities.dragon!.asset)
          Object.assign(slot, same);
    });
    const { failures } = await specMatch(context(dir), browser);
    expect(failures.map((f) => f.message)).toContainEqual(
      expect.stringMatching(/The player can't be seen/),
    );
  });
});
