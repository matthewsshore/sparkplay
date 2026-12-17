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
import { JUST_PLAY_CHECK_SECONDS, ruleCheckFor, ruleCheckResult } from './rule-check.js';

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
      name: 'collecting 5 star wins',
      complete: true,
      levels: [{ kind: 'collect', entity: 'star', count: 5, waitSeconds: 6 }],
    });
    m.rules.win = { type: 'reach-goal', entity: 'star' };
    expect(ruleCheckFor(m, gaps)?.levels[0]?.kind).toBe('reach-goal');
    m.rules.win = { type: 'survive', seconds: 30 };
    expect(ruleCheckFor(m, gaps)?.levels[0]).toMatchObject({ kind: 'survive', seconds: 30 });
    m.rules.win = { type: 'score', points: 10 };
    expect(ruleCheckFor(m, gaps)).toBeUndefined();
    m.rules.win = { type: 'just-play' };
    expect(ruleCheckFor(m, gaps)).toMatchObject({
      name: 'the game keeps going (no winning)',
      complete: true,
      levels: [{ kind: 'just-play', seconds: JUST_PLAY_CHECK_SECONDS }],
    });
  });

  it('stops at a just-play level: only a script moves on from it', () => {
    const m = blank();
    const first = m.scenes[0]!;
    m.scenes = [
      { ...first, id: 'one' },
      { ...first, id: 'two', win: { type: 'just-play' } },
      { ...first, id: 'three' },
    ];
    const check = ruleCheckFor(m, new Map())!;
    expect(check.levels.map((l) => l.kind)).toEqual(['collect', 'just-play']);
    expect(check.complete).toBe(false);
    m.scenes = m.scenes.slice(0, 2);
    expect(ruleCheckFor(m, new Map())!.complete).toBe(true);
  });

  it('says a passing just-play check kept going, not that it was won', () => {
    const m = blank();
    m.rules.win = { type: 'just-play' };
    const check = ruleCheckFor(m, new Map())!;
    const run = { pass: true, seed: 1, steps: 1200, inputLog: [] } as unknown as Parameters<
      typeof ruleCheckResult
    >[1];
    expect(ruleCheckResult(check, run)).toMatchObject({
      pass: true,
      message: 'The game has no winning and kept going, as its rules say.',
    });
  });

  it('plays each level by its own win rule, stopping before one the bots judge', () => {
    const m = blank();
    const gaps = new Map<string, number>();
    const first = m.scenes[0]!;
    m.scenes = [
      { ...first, id: 'one', win: { type: 'reach-goal', entity: 'flag' } },
      { ...first, id: 'two' },
      { ...first, id: 'three', win: { type: 'score', points: 10 } },
    ];
    const check = ruleCheckFor(m, gaps)!;
    expect(check.levels.map((l) => l.name)).toEqual(['reaching the flag', 'collecting 5 star']);
    expect(check.complete).toBe(false);
    expect(check.name).toBe('level 1: reaching the flag; level 2: collecting 5 star');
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

  /**
   * The blank game (collect 5 stars) with scenario files and, optionally, another win count or
   * a change to the raw manifest.
   */
  function blankWith(
    files: Record<string, unknown[]>,
    winCount?: number,
    change?: (raw: { scenes: Record<string, unknown>[] }) => void,
  ): QaContext {
    const dir = copyGame('blank');
    mkdirSync(join(dir, 'scenarios'), { recursive: true });
    for (const [file, list] of Object.entries(files))
      writeFileSync(join(dir, 'scenarios', file), JSON.stringify(list));
    const manifestFile = join(dir, 'src', 'manifest.json');
    const raw = JSON.parse(readFileSync(manifestFile, 'utf8')) as {
      rules: { win: { count: number } };
    };
    if (winCount !== undefined) raw.rules.win.count = winCount;
    change?.(raw as unknown as { scenes: Record<string, unknown>[] });
    writeFileSync(manifestFile, JSON.stringify(raw));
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

  it("a winnable game: every written test is advice; the game's own tests still count", async () => {
    const ctx = blankWith({ 'spec-1.json': [wrongGuess, notAWinTest], 'own.json': [wrongGuess] });
    const session = await openGame(ctx, browser);
    try {
      const failures = await scenarios(ctx, session.page);
      const of = (text: string) => failures.filter((f) => f.message.includes(text));
      // The spec's wrong win guess: noted, not blocking.
      const spec = of('two stars win').find((f) => f.message.includes('advice only'));
      expect(spec?.severity).toBe('minor');
      // The game's own scenario: still major. A written test of another rule: advice too
      // (Stage 2: promises QA can check are checked in plain code, promises.json).
      expect(of('two stars win').filter((f) => f.severity === 'major')).toHaveLength(1);
      expect(of('lives start at 9')[0]?.severity).toBe('minor');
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

  it("a game that can't be won as its rules say fails the rule check; the written guess stays advice", async () => {
    // Five stars in the level, but the rule asks for 99.
    const ctx = blankWith({ 'spec-1.json': [wrongGuess] }, 99);
    const session = await openGame(ctx, browser);
    try {
      const failures = await scenarios(ctx, session.page);
      const rule = failures.find((f) => f.message.includes("doesn't end the way its rules say"));
      expect(rule?.severity).toBe('major');
      expect(rule?.message).toMatch(/Collected 5 of 99 star, and no more appeared/);
      const guess = failures.find((f) => f.message.includes('two stars win'));
      expect(guess?.severity).toBe('minor');
      // Not told the rule check won (it didn't).
      expect(guess?.message).not.toMatch(/won the game the way its rules say/);
    } finally {
      await session.close();
    }
  });

  it('a just-play game passes by keeping going, and fails when it ends by itself', async () => {
    const justPlay = (raw: { scenes: Record<string, unknown>[] }) => {
      (raw as unknown as { rules: { win: unknown } }).rules.win = { type: 'just-play' };
    };
    const keeps = blankWith({}, undefined, justPlay);
    let session = await openGame(keeps, browser);
    try {
      const failures = await scenarios(keeps, session.page);
      expect(failures.filter((f) => f.message.includes('rules say'))).toEqual([]);
      const rule = JSON.parse(readFileSync(join(keeps.workDir, 'rule-check.json'), 'utf8')) as {
        pass: boolean;
        message: string;
      };
      expect(rule.pass).toBe(true);
      expect(rule.message).toMatch(/kept going/);
    } finally {
      await session.close();
    }

    // A script that ends the game after 5 seconds: not what "just play" promises.
    const ends = blankWith({}, undefined, (raw) => {
      justPlay(raw);
      (raw as unknown as { hooks: unknown[] }).hooks = [{ on: 'start', script: 'endSoon' }];
    });
    writeFileSync(
      join(ends.gameDir, 'src', 'scripts.ts'),
      "import type { ScriptFn } from '@sparkplay/sdk';\n" +
        'export const scripts: Record<string, ScriptFn> = {\n' +
        '  endSoon: (context) => {\n' +
        '    context.timers.after(5, (c) => c.lose());\n' +
        '  },\n' +
        '};\n',
    );
    writeFileSync(
      join(ends.gameDir, 'src', 'main.ts'),
      "import { createGame } from '@sparkplay/sdk';\n" +
        "import assets from './asset-pack.json';\n" +
        "import manifest from './manifest.json';\n" +
        "import { scripts } from './scripts';\n\n" +
        "createGame({ parent: 'game', manifest, assets, scripts });\n",
    );
    session = await openGame(ends, browser);
    try {
      const failures = await scenarios(ends, session.page);
      const rule = failures.find((f) => f.message.includes("doesn't end the way its rules say"));
      expect(rule?.severity).toBe('major');
      expect(rule?.message).toMatch(/no winning and should keep going, but it ended "lost"/);
    } finally {
      await session.close();
    }
  });

  /** Two levels: level 1 is won by reaching a star; level 2 by the game's rule (collect 5). */
  const twoLevels = (secondWin?: unknown) => (raw: { scenes: Record<string, unknown>[] }) => {
    const first = raw.scenes[0]!;
    raw.scenes = [
      { ...first, id: 'one', win: { type: 'reach-goal', entity: 'star' } },
      { ...first, id: 'two', ...(secondWin ? { win: secondWin } : {}) },
    ];
  };

  it('a game with levels: each level is played by its own rule, and the last one wins', async () => {
    const ctx = blankWith({}, undefined, twoLevels());
    const session = await openGame(ctx, browser);
    try {
      const failures = await scenarios(ctx, session.page);
      expect(failures.filter((f) => f.message.includes('rules say'))).toEqual([]);
      const rule = JSON.parse(readFileSync(join(ctx.workDir, 'rule-check.json'), 'utf8')) as {
        pass: boolean;
        name: string;
      };
      expect(rule.pass).toBe(true);
      expect(rule.name).toBe('level 1: reaching the star; level 2: collecting 5 star');
    } finally {
      await session.close();
    }
  });

  it("a level that can't be finished fails the rule check, naming the level", async () => {
    // Level 1 asks for 99 stars and has 5; level 2 (the game's rule) is never reached.
    const ctx = blankWith({}, undefined, (raw) => {
      const first = raw.scenes[0]!;
      raw.scenes = [
        { ...first, id: 'one', win: { type: 'collect', entity: 'star', count: 99 } },
        { ...first, id: 'two' },
      ];
    });
    const session = await openGame(ctx, browser);
    try {
      const failures = await scenarios(ctx, session.page);
      const rule = failures.find((f) => f.message.includes("doesn't end the way its rules say"));
      expect(rule?.severity).toBe('major');
      expect(rule?.message).toMatch(/Level 1: Collected 5 of 99 star, and no more appeared/);
    } finally {
      await session.close();
    }
  });

  it('a scenario reaches a later level with finishLevel, without counting', async () => {
    const promise = {
      name: 'level 2 still has five stars to collect',
      steps: [
        { do: 'finishLevel' },
        { expect: 'sceneIndex', op: '==', value: 1 },
        { expect: 'count.star', op: '==', value: 5 },
        { expect: 'status', op: '==', value: 'playing' },
        { do: 'finishLevel' },
        { expect: 'status', op: '==', value: 'won' },
      ],
    };
    const ctx = blankWith({ 'spec-1.json': [promise] }, undefined, twoLevels());
    const session = await openGame(ctx, browser);
    try {
      const failures = await scenarios(ctx, session.page);
      // (The blank game's own scenarios assume one level; only the promise matters here.)
      expect(failures.filter((f) => f.message.includes('level 2 still has'))).toEqual([]);
      expect(failures.filter((f) => f.message.includes('rules say'))).toEqual([]);
    } finally {
      await session.close();
    }
  });

  it("finishLevel fails, naming the level, when the level can't be finished", async () => {
    const promise = { name: 'reach level 2', steps: [{ do: 'finishLevel' }] };
    const ctx = blankWith({ 'own.json': [promise] }, undefined, (raw) => {
      const first = raw.scenes[0]!;
      raw.scenes = [
        { ...first, id: 'one', win: { type: 'collect', entity: 'star', count: 99 } },
        { ...first, id: 'two' },
      ];
    });
    const session = await openGame(ctx, browser);
    try {
      const failures = await scenarios(ctx, session.page);
      const own = failures.find((f) => f.message.includes('"reach level 2"'));
      expect(own?.message).toMatch(/Level 1: Collected 5 of 99 star/);
    } finally {
      await session.close();
    }
  });
});
