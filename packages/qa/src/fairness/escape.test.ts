import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadManifest } from '@sparkplay/sdk/headless';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import { escapeCheck, escapeRun } from './escape.js';

const repo = join(import.meta.dirname, '..', '..', '..', '..');
const reference = (game: string) =>
  loadManifest(
    JSON.parse(readFileSync(join(repo, 'games/reference', game, 'src/manifest.json'), 'utf8')),
  );

/** A walk-around arena with `chasers` chasing at `speed` around the hero. */
function arena(chasers: number, speed: number): GameManifest {
  return GameManifestSchema.parse({
    manifestVersion: 1,
    title: 'Arena',
    assets: { hero: { kind: 'hero' }, bee: { kind: 'enemy' }, star: { kind: 'collectible' } },
    entities: {
      hero: {
        asset: 'hero',
        size: { width: 48, height: 48 },
        behaviors: [{ type: 'top-down', speed: 200 }],
      },
      bee: {
        asset: 'bee',
        size: { width: 48, height: 48 },
        behaviors: [{ type: 'hazard' }, { type: 'chase', speed, range: 2000 }],
      },
      star: { asset: 'star', behaviors: [{ type: 'collectible' }] },
    },
    player: 'hero',
    rules: { win: { type: 'collect', entity: 'star', count: 1 }, lives: 5 },
    scenes: [
      {
        id: 'arena',
        spawns: [
          { place: 'at', entity: 'hero', x: 360, y: 900 },
          { place: 'at', entity: 'star', x: 360, y: 100 },
          ...Array.from({ length: chasers }, (_, i) => ({
            place: 'at' as const,
            entity: 'bee',
            x: 160 + i * 100,
            y: 600,
          })),
        ],
      },
    ],
    hooks: [],
  });
}

describe('the escape check (after a hit, running away gets away)', () => {
  it('passes a fair game: one slow chaser', async () => {
    const run = await escapeRun(arena(1, 80));
    expect(run.hit).toBe(true);
    expect(run.lostRunning).toBe(0);
    expect(await escapeCheck(arena(1, 80))).toEqual([]);
  });

  it('flags a game where fast chasers crowd the hero', async () => {
    const failures = await escapeCheck(arena(5, 320));
    expect(failures).toHaveLength(1);
    expect(failures[0]!.message).toMatch(/running away didn't help/);
  });

  it('passes the walk-around reference games, and skips games it does not apply to', async () => {
    for (const game of ['cat-vs-broccoli', 'bunny-garden-dash', 'hill-3d'])
      expect(await escapeCheck(reference(game)), game).toEqual([]);
    expect(await escapeCheck(reference('fox-forest'))).toEqual([]);
  });
});
