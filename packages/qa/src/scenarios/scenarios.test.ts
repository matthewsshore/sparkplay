import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { loadManifest } from '@sparkplay/sdk/headless';
import { openGame } from '../browser-session.js';
import type { QaContext } from '../layers/layer.js';
import { scenarios } from '../layers/play.js';
import { copyGame, removeCopies } from '../mutation/workspace.js';
import { loadScenarios, parseScenario } from './load.js';

describe('parseScenario', () => {
  it('accepts a valid scenario', () => {
    const result = parseScenario({
      name: 'star scores',
      steps: [
        { do: 'cheat', invincible: true },
        { save: 'score', as: 'before' },
        { do: 'teleport', to: { entity: 'star' } },
        { expect: 'score', op: '>', value: '$before' },
      ],
    });
    expect(result.errors).toEqual([]);
    expect(result.scenario?.steps).toHaveLength(4);
  });

  it('explains mistakes step by step, readably', () => {
    const result = parseScenario({
      name: 'bad',
      steps: [
        { do: 'jump' },
        { expect: 'scroe', op: '>', value: 1 },
        { wat: 1 },
        { do: 'wait', seconds: -1 },
      ],
    });
    expect(result.errors).toEqual([
      expect.stringMatching(
        /^steps\.0\.do: Unknown do "jump"\. .*Expected one of: "cheat", "teleport"/,
      ),
      expect.stringMatching(/^steps\.1\.expect: Unknown quantity "scroe"/),
      'steps.2: A step needs "do", "expect" or "save".',
      expect.stringMatching(/^steps\.3\.seconds: /),
    ]);
  });
});

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser.close();
  removeCopies();
});

describe('scenario runner', { timeout: 120_000 }, () => {
  function withScenarios(game: string, list: unknown[]): QaContext {
    const dir = copyGame(game);
    mkdirSync(join(dir, 'scenarios'), { recursive: true });
    writeFileSync(join(dir, 'scenarios', 'test.json'), JSON.stringify(list));
    return {
      gameDir: dir,
      gameId: game,
      workDir: mkdtempSync(join(tmpdir(), 'qa-scen-')),
      manifest: loadManifest(JSON.parse(readFileSync(join(dir, 'src', 'manifest.json'), 'utf8'))),
      metrics: { fps: 0, bundleKb: 0 },
      budgetSeconds: 10,
    };
  }

  it('runs passing and failing scenarios and reports the failing step with a replay', async () => {
    const ctx = withScenarios('dragon-star-dash', [
      {
        name: 'star scores',
        steps: [
          { do: 'cheat', invincible: true },
          { do: 'teleport', to: { entity: 'star' } },
          { expect: 'score', op: '>=', value: 1 },
        ],
      },
      { name: 'wrong on purpose', steps: [{ expect: 'lives', op: '==', value: 9 }] },
      {
        name: 'never happens',
        steps: [{ do: 'waitUntil', expect: 'status', op: '==', value: 'won', seconds: 1 }],
      },
    ]);
    expect(loadScenarios(ctx.gameDir).scenarios).toHaveLength(3 + 3); // Plus the game's own three.
    const session = await openGame(ctx, browser);
    try {
      const failures = await scenarios(ctx, session.page);
      expect(failures.map((f) => f.message)).toEqual([
        'Scenario "wrong on purpose" failed at step 0: Expected lives == 9, got 3.',
        'Scenario "never happens" failed at step 0: status never became == "won" within 1 s (it is "playing").',
      ]);
      expect(failures[0]!.replay?.inputLog).toMatch(/scenario-test-json-1\.json$/);
    } finally {
      await session.close();
    }
  });

  it('a written test (spec-N) that fails is advice; a hand-written one fails the game', async () => {
    const wrong = { name: 'wrong on purpose', steps: [{ expect: 'lives', op: '==', value: 9 }] };
    const ctx = withScenarios('dragon-star-dash', [wrong]);
    writeFileSync(join(ctx.gameDir, 'scenarios', 'spec-1.json'), JSON.stringify(wrong));
    const session = await openGame(ctx, browser);
    try {
      const failures = await scenarios(ctx, session.page);
      expect(failures.map((f) => [f.severity, f.suspectedArea])).toEqual([
        ['minor', 'scenarios/spec-1.json'],
        ['major', 'scenarios/test.json'],
      ]);
      expect(failures[0]!.message).toMatch(/advice only/);
    } finally {
      await session.close();
    }
  });

  it('compares positions within 2 px', async () => {
    const ctx = withScenarios('blank', [
      {
        name: 'near enough',
        steps: [
          { do: 'teleport', to: { x: 300, y: 300 } },
          { save: 'player.x', as: 'x' },
          { expect: 'player.x', op: '==', value: '$x' },
          { expect: 'player.x', op: '!=', value: 400 },
        ],
      },
      {
        name: 'too far',
        steps: [
          { do: 'teleport', to: { x: 300, y: 300 } },
          { do: 'wait', seconds: 0.1 },
          { expect: 'player.x', op: '==', value: 310 },
        ],
      },
    ]);
    const session = await openGame(ctx, browser);
    try {
      const messages = (await scenarios(ctx, session.page)).map((f) => f.message);
      expect(messages.filter((m) => m.includes('near enough'))).toEqual([]);
      expect(messages.find((m) => m.includes('too far'))).toMatch(/Expected player\.x == 310/);
    } finally {
      await session.close();
    }
  });

  it('gives a check right after an action up to a second for the game to react', async () => {
    // A hurt or a pickup can land a few frames after a touch: game time stands in for that here.
    const ctx = withScenarios('blank', [
      {
        name: 'comes true soon after the teleport',
        steps: [
          { do: 'teleport', to: { x: 100, y: 100 } },
          { expect: 'time', op: '>=', value: 0.5 },
          // Checks in a row after one action share the wait.
          { expect: 'time', op: '>=', value: 0.6 },
        ],
      },
      {
        name: 'never comes true',
        steps: [
          { do: 'teleport', to: { x: 100, y: 100 } },
          { expect: 'time', op: '>=', value: 5 },
        ],
      },
      {
        name: 'no action, no wait',
        steps: [{ expect: 'time', op: '>=', value: 0.5 }],
      },
    ]);
    const session = await openGame(ctx, browser);
    try {
      const messages = (await scenarios(ctx, session.page)).map((f) => f.message);
      expect(messages.filter((m) => m.includes('comes true soon'))).toEqual([]);
      expect(messages.find((m) => m.includes('never comes true'))).toMatch(
        /failed at step 1: Expected time >= 5, got 1\.\d+\./,
      );
      expect(messages.find((m) => m.includes('no action, no wait'))).toMatch(
        /failed at step 0: Expected time >= 0\.5, got 0\./,
      );
    } finally {
      await session.close();
    }
  });

  it('goes straight to the status check when the game ends sooner than the scenario counted', async () => {
    // Six rounds of "wait for a star, take it" in a game won at five: the sixth can never come.
    const rounds = Array.from({ length: 6 }, () => [
      { do: 'waitUntil', expect: 'count.star', op: '>=', value: 1, seconds: 1 },
      { do: 'teleport', to: { entity: 'star' } },
    ]).flat();
    const ctx = withScenarios('blank', [
      {
        name: 'overshoots, then checks the win',
        steps: [
          ...rounds,
          // Mid-game checks the scenario predicted by counting its own steps: skipped once won.
          { expect: 'collected.star', op: '==', value: 4 },
          { expect: 'status', op: '==', value: 'playing' },
          { do: 'waitUntil', expect: 'status', op: '==', value: 'won', seconds: 1 },
        ],
      },
      {
        name: 'overshoots, then expects a loss',
        steps: [...rounds, { expect: 'status', op: '==', value: 'lost' }],
      },
    ]);
    const session = await openGame(ctx, browser);
    try {
      const messages = (await scenarios(ctx, session.page)).map((f) => f.message);
      expect(messages.filter((m) => m.includes('overshoots, then checks the win'))).toEqual([]);
      expect(messages).toContain(
        'Scenario "overshoots, then expects a loss" failed at step 12: Expected status == "lost", got "won".',
      );
    } finally {
      await session.close();
    }
  });
});
