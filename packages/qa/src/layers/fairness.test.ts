import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { loadManifest } from '@sparkplay/sdk/headless';
import type { GameManifest } from '@sparkplay/spec';
import { copyGame, editFile, removeCopies } from '../mutation/workspace.js';
import { cheatPlan, fairness } from './fairness.js';
import type { QaContext } from './layer.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser.close();
  removeCopies();
});

function context(gameDir: string): QaContext {
  return {
    gameDir,
    gameId: 'test',
    workDir: mkdtempSync(join(tmpdir(), 'qa-fair-')),
    manifest: loadManifest(JSON.parse(readFileSync(join(gameDir, 'src', 'manifest.json'), 'utf8'))),
    metrics: { fps: 0, bundleKb: 0 },
    budgetSeconds: 30,
  };
}
const editManifest = (dir: string, change: (m: GameManifest) => void) =>
  editFile(dir, 'src/manifest.json', (s) => {
    const m = JSON.parse(s) as GameManifest;
    change(m);
    return JSON.stringify(m, null, 2);
  });

describe('cheatPlan', () => {
  it('gives the cheats-on bot each scene win rule and enough time', () => {
    const dir = copyGame('cat-vs-broccoli');
    const plan = cheatPlan(context(dir).manifest!);
    expect(plan.wins).toEqual([{ type: 'survive', seconds: 60 }]);
    expect(plan.maxSeconds).toBe(70);
    expect(plan.collectibles).toContain('fish-snack');
  });
});

describe('fairness layer', { timeout: 180_000 }, () => {
  it('passes a good game', async () => {
    const result = await fairness(context(copyGame('dragon-star-dash')), browser);
    expect(result.failures).toEqual([]);
    expect(result.note).toMatch(/^cheats: won/);
  });

  it("counts winning a sneak peek's level as a win", async () => {
    const dir = copyGame('dragon-star-dash');
    editFile(dir, 'src/main.ts', (s) => s.replace('createGame({', 'createGame({ sneakPeek: {},'));
    const result = await fairness(context(dir), browser);
    expect(result.failures).toEqual([]);
    expect(result.note).toMatch(/^cheats: peek-over/);
  });

  it('fails a game that even a cheating bot cannot win in time', async () => {
    const dir = copyGame('dragon-star-dash');
    editManifest(dir, (m) => (m.rules.timeLimit = 5));
    const { failures } = await fairness(context(dir), browser);
    expect(failures.find((f) => f.severity === 'blocker')?.message).toMatch(
      /Even with cheats .* time ran out/,
    );
  });

  it('fails a game that is over in seconds', async () => {
    const dir = copyGame('cat-vs-broccoli');
    editManifest(dir, (m) => {
      m.rules.lives = 1;
      const chase = m.entities.broccoli!.behaviors.find((b) => b.type === 'chase');
      if (chase?.type === 'chase') chase.speed = 900;
    });
    const { failures } = await fairness(context(dir), browser);
    const over = failures.find((f) => /over in seconds/.test(f.message));
    expect(over?.severity).toBe('major');
    expect(over?.replay).toBeDefined();
  });

  it('fails a game whose chasers are too fast to get away from', async () => {
    const dir = copyGame('cat-vs-broccoli');
    editManifest(dir, (m) => {
      const chase = m.entities.broccoli!.behaviors.find((b) => b.type === 'chase');
      if (chase?.type === 'chase') chase.speed = 900;
    });
    const { failures } = await fairness(context(dir), browser);
    // The hurt rule (a push away and 2 s of safety) keeps the hero alive past the first seconds,
    // but running from broccoli this fast doesn't help: the escape check catches it.
    const escape = failures.find((f) => /running away didn't help/.test(f.message));
    expect(escape).toBeDefined();
  });

  it('fails a game that wins by itself', async () => {
    const dir = copyGame('bunny-garden-dash');
    editManifest(dir, (m) => (m.rules.win = { type: 'collect', entity: 'carrot', count: 1 }));
    const { failures } = await fairness(context(dir), browser);
    expect(failures.map((f) => f.message)).toContainEqual(
      expect.stringMatching(/won without doing anything/),
    );
  });

  it('includes the static checks', async () => {
    const dir = copyGame('fox-forest');
    editManifest(dir, (m) => {
      const flag = m.scenes[0]!.spawns.find((s) => s.entity === 'flag');
      if (flag?.place === 'at') flag.y = 250;
    });
    const { failures } = await fairness(context(dir), browser);
    expect(failures.map((f) => f.message)).toContainEqual(
      expect.stringMatching(/"flag" can't be reached/),
    );
  });
});
