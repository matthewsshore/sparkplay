import { describe, expect, it } from 'vitest';
import { validateGameManifest, type GameManifest } from '@sparkplay/spec';
import { loadManifest } from './manifest.js';
import { arenaManifest } from './test-manifests.js';
import { World } from './world.js';

/** The arena's first scene with a tile map: a ground row of solids and a row of stars. */
function tiled(rows: string[], legend: Record<string, string> = { '#': 'ground', '*': 'star' }) {
  const m: GameManifest = arenaManifest();
  m.assets.ground = { kind: 'terrain' };
  m.entities.ground = {
    asset: 'ground',
    size: { width: 64, height: 64 },
    behaviors: [{ type: 'solid' }],
  };
  m.rules.win = { type: 'collect', entity: 'star', count: 99 };
  m.scenes = [{ ...m.scenes[0]!, tiles: { size: 64, legend, rows } }];
  return m;
}

describe('tile maps', () => {
  it('places one entity per legend character, centered in its cell', () => {
    const rows = ['..*.*', '.....', '#####'];
    const w = new World(loadManifest(tiled(rows)), { seed: 1 });
    const state = w.getState();
    const stars = state.entities.filter((e) => e.entity === 'star' && e.y === 32);
    expect(stars.map((s) => s.x)).toEqual([160, 288]);
    const ground = state.entities.filter((e) => e.entity === 'ground');
    expect(ground).toHaveLength(5);
    expect(ground[0]).toMatchObject({ x: 32, y: 160 });
  });

  it('honors the origin, and tiles block like any solid', () => {
    const m = tiled(['####'], { '#': 'ground' });
    m.scenes[0]!.tiles!.origin = { x: 0, y: 1000 };
    const w = new World(loadManifest(m), { seed: 1 });
    w.setCheat('invincible', true);
    w.teleportPlayer(100, 900);
    for (let i = 0; i < 5; i++) w.step();
    // The hero is top-down (no gravity), so walk it down onto the tiles.
    for (let i = 0; i < 120; i++) {
      w.setInput(['down']);
      w.step();
    }
    expect(w.player!.y + w.player!.height / 2).toBeCloseTo(1000);
  });

  it('counts tile entities as present for the win check', () => {
    const m = tiled(['*.*'], { '*': 'star' });
    m.scenes[0]!.spawns = m.scenes[0]!.spawns.filter((s) => s.entity !== 'star');
    m.rules.win = { type: 'collect', entity: 'star', count: 2 };
    expect(validateGameManifest(m).ok).toBe(true);
  });

  it('explains tile map mistakes', () => {
    const errors = (m: GameManifest) => {
      const r = validateGameManifest(m);
      return r.ok ? [] : r.errors;
    };
    expect(errors(tiled(['#x#']))).toContain(
      'scenes.0.tiles.legend: Characters "x" appear in "rows" but not in "legend". Add them to the legend or use "." for empty.',
    );
    expect(errors(tiled(['#'], { '#': 'hero' }))[0]).toMatch(
      /^scenes\.0\.tiles\.legend\.#: The player can't be placed by tiles/,
    );
    expect(errors(tiled(['#'], { '#': 'grund' }))[0]).toMatch(
      /Unknown entity "grund"\. Did you mean "ground"\?/,
    );
    expect(errors(tiled(['#'.repeat(12)]))[0]).toMatch(
      /tile map is 768 x 64 pixels .* scene is 720 x 1280/,
    );
    expect(errors(tiled(['#'], { '..': 'ground' }))[0]).toMatch(/Invalid legend key "\.\."/);
  });
});
