import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { loadManifest } from '@sparkplay/sdk/headless';
import type { GameManifest } from '@sparkplay/spec';
import { openGame } from '../browser-session.js';
import type { QaContext } from '../layers/layer.js';
import { isWinScenario, scenarios } from '../layers/play.js';
import { copyGame, removeCopies } from '../mutation/workspace.js';
import { ruleCheckFor } from './rule-check.js';

const blank = (): GameManifest =>
  loadManifest(
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, '../../../../games/reference/blank/src/manifest.json'),
        'utf8',
      ),
    ),
  );

describe('rule checks from the win rule', () => {
  it('collect, reach the goal and survive get a check; the rest are left to the bots', () => {
    const m = blank();
    const gaps = new Map([['star', 4]]);
    expect(ruleCheckFor(m, gaps)).toMatchObject({
      kind: 'collect',
      entity: 'star',
      count: 5,
      waitSeconds: 6,
    });
    m.rules.win = { type: 'reach-goal', entity: 'star' };
    expect(ruleCheckFor(m, gaps)?.kind).toBe('reach-goal');
    m.rules.win = { type: 'survive', seconds: 30 };
    expect(ruleCheckFor(m, gaps)).toMatchObject({ kind: 'survive', seconds: 30 });
    m.rules.win = { type: 'score', points: 10 };
    expect(ruleCheckFor(m, gaps)).toBeUndefined();
  });

  it('knows a win scenario by its last status check', () => {
    const wins = {
      name: 'w',
      steps: [{ do: 'waitUntil', expect: 'status', op: '==', value: 'won', seconds: 1 }],
    };
    const loses = { name: 'l', steps: [{ expect: 'status', op: '==', value: 'lost' }] };
    expect(isWinScenario(wins as never)).toBe(true);
    expect(isWinScenario(loses as never)).toBe(false);
  });
});

describe('rule check and advice-only scenarios in the play layer', { timeout: 180_000 }, () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser.close();
    removeCopies();
  });

  /** The blank game (collect 5 stars) with scenario files and, optionally, another win count. */
  function blankWith(files: Record<string, unknown[]>, winCount?: number): QaContext {
    const dir = copyGame('blank');
    mkdirSync(join(dir, 'scenarios'), { recursive: true });
    for (const [file, list] of Object.entries(files))
      writeFileSync(join(dir, 'scenarios', file), JSON.stringify(list));
    const manifestFile = join(dir, 'src', 'manifest.json');
    const raw = JSON.parse(readFileSync(manifestFile, 'utf8')) as {
      rules: { win: { count: number } };
    };
    if (winCount !== undefined) {
      raw.rules.win.count = winCount;
      writeFileSync(manifestFile, JSON.stringify(raw));
    }
    return {
      gameDir: dir,
      gameId: 'blank',
      workDir: mkdtempSync(join(tmpdir(), 'qa-rule-')),
      manifest: loadManifest(raw),
      metrics: { fps: 0, bundleKb: 0 },
      budgetSeconds: 10,
    };
  }

  /** A model-written win test that guesses wrong: two stars, then expects the win. */
  const wrongGuess = {
    name: 'two stars win',
    steps: [
      { do: 'cheat', invincible: true },
      { do: 'teleport', to: { entity: 'star' } },
      { do: 'teleport', to: { entity: 'star' } },
      { do: 'waitUntil', expect: 'status', op: '==', value: 'won', seconds: 1 },
    ],
  };
  const notAWinTest = {
    name: 'lives start at 9',
    steps: [{ expect: 'lives', op: '==', value: 9 }],
  };

  it('a winnable game: wrong win guesses become advice; other tests still count', async () => {
    const ctx = blankWith({ 'spec-1.json': [wrongGuess, notAWinTest], 'own.json': [wrongGuess] });
    const session = await openGame(ctx, browser);
    try {
      const failures = await scenarios(ctx, session.page);
      const of = (text: string) => failures.filter((f) => f.message.includes(text));
      // The spec's wrong win guess: noted, not blocking.
      const spec = of('two stars win').find((f) => f.message.includes('advice only'));
      expect(spec?.severity).toBe('minor');
      // The game's own scenario, and a spec test of another rule: still major.
      expect(of('two stars win').filter((f) => f.severity === 'major')).toHaveLength(1);
      expect(of('lives start at 9')[0]?.severity).toBe('major');
      // No rule-check failure: collecting 5 stars wins.
      expect(of("doesn't end the way its rules say")).toEqual([]);
      const rule = JSON.parse(readFileSync(join(ctx.workDir, 'rule-check.json'), 'utf8')) as {
        pass: boolean;
      };
      expect(rule.pass).toBe(true);
    } finally {
      await session.close();
    }
  });

  it("a game that can't be won as its rules say fails the rule check, and nothing becomes advice", async () => {
    // Five stars in the level, but the rule asks for 99.
    const ctx = blankWith({ 'spec-1.json': [wrongGuess] }, 99);
    const session = await openGame(ctx, browser);
    try {
      const failures = await scenarios(ctx, session.page);
      const rule = failures.find((f) => f.message.includes("doesn't end the way its rules say"));
      expect(rule?.severity).toBe('major');
      expect(rule?.message).toMatch(/Collected 5 of 99 star, and no more appeared/);
      expect(failures.find((f) => f.message.includes('two stars win'))?.severity).toBe('major');
    } finally {
      await session.close();
    }
  });
});
