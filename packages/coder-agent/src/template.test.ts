import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { QaReport } from '@sparkplay/qa';
import {
  GameSpecSchema,
  MOVEMENT_BEHAVIORS,
  validateGameManifest,
  type GameSpec,
} from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { buildFromTemplate, TEMPLATES, templateGame } from './template.js';

const spec: GameSpec = GameSpecSchema.parse(
  JSON.parse(readFileSync(join(repoRoot, 'packages/spec/examples/dragon-star-dash.json'), 'utf8')),
);
const roots: string[] = [];
afterAll(() => {
  for (const dir of roots) rmSync(dir, { recursive: true, force: true });
});

describe('the guaranteed version', () => {
  it('has a reference game for every kind of game', () => {
    for (const movement of MOVEMENT_BEHAVIORS) expect(TEMPLATES[movement], movement).toBeDefined();
  });

  it("is the kind's reference game with the kid's title", () => {
    const { template, manifest } = templateGame(spec);
    expect(template).toBe('dragon-star-dash');
    expect(manifest.title).toBe('Dragon Star Dash');
    const walker = templateGame({
      ...spec,
      core: { ...spec.core, movement: { value: 'top-down', source: 'kid', locked: false } },
    });
    expect(walker.template).toBe('hill-3d');
    expect(walker.manifest.display?.view).toBe('3d');
  });

  it('keeps "Just play" a game with no winning and no time limit', () => {
    const { manifest } = templateGame({
      ...spec,
      core: { ...spec.core, win: { value: { type: 'just-play' }, source: 'kid', locked: false } },
    });
    expect(manifest.rules.win).toEqual({ type: 'just-play' });
    expect(manifest.rules.timeLimit).toBeUndefined();
    expect(manifest.scenes.every((s) => s.win === undefined)).toBe(true);
    expect(validateGameManifest(manifest).ok).toBe(true);
  });

  it("is written and checked by QA without the full idea's scenarios", async () => {
    const root = mkdtempSync(join(tmpdir(), 'template-'));
    roots.push(root);
    const pass: QaReport = {
      gameId: 'x',
      version: 1,
      pass: true,
      failures: [],
      metrics: { fps: 60, bundleKb: 200, durationMs: 1 },
      layers: [],
    };
    const result = await buildFromTemplate({
      spec,
      id: 'rescued',
      root,
      qa: () => Promise.resolve({ report: pass, durationMs: 1 }),
    });
    expect(result).toMatchObject({ ok: true, template: 'dragon-star-dash' });
    expect(result.gameDir).toBe(join(root, 'rescued'));
  });
});
