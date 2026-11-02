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
});
