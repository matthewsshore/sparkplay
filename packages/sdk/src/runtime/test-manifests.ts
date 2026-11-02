/** Small manifests for SDK unit tests. Not exported from the package. */
import type { GameManifest } from '@sparkplay/spec';

/** One hero and one star in one scene. */
export function minimalManifest(): GameManifest {
  return {
    manifestVersion: 1,
    title: 'Minimal',
    assets: {
      hero: { kind: 'hero' },
      star: { kind: 'collectible' },
    },
    entities: {
      hero: { asset: 'hero', behaviors: [{ type: 'top-down' }] },
      star: {
        asset: 'star',
        size: { width: 32, height: 32 },
        behaviors: [{ type: 'collectible' }],
      },
    },
    player: 'hero',
    rules: { win: { type: 'collect', entity: 'star', count: 3 } },
    scenes: [
      {
        id: 'field',
        spawns: [
          { place: 'at', entity: 'hero', x: 360, y: 640 },
          { place: 'scatter', entity: 'star', count: 5 },
        ],
      },
      {
        id: 'meadow',
        size: { width: 2000, height: 1280 },
        camera: { follow: 'hero' },
        spawns: [
          { place: 'at', entity: 'hero', x: 100, y: 640 },
          {
            place: 'scatter',
            entity: 'star',
            count: 4,
            area: { x: 1000, y: 100, width: 500, height: 200 },
          },
        ],
      },
    ],
    hooks: [],
  };
}

/**
 * A small arena for gameplay tests: the hero at (100, 100) with 3 lives, a star (5 points)
 * right on top of it, a spike at (300, 100), a flag at (500, 100), and a second scene.
 * Tests move the hero with teleports.
 */
export function arenaManifest(): GameManifest {
  return {
    manifestVersion: 1,
    title: 'Arena',
    assets: {
      hero: { kind: 'hero' },
      star: { kind: 'collectible' },
      spike: { kind: 'hazard' },
      flag: { kind: 'collectible' },
    },
    entities: {
      hero: { asset: 'hero', size: { width: 40, height: 40 }, behaviors: [{ type: 'top-down' }] },
      star: {
        asset: 'star',
        size: { width: 20, height: 20 },
        body: 'circle',
        behaviors: [{ type: 'collectible', points: 5 }],
      },
      spike: { asset: 'spike', size: { width: 40, height: 40 }, behaviors: [{ type: 'hazard' }] },
      flag: { asset: 'flag', size: { width: 40, height: 40 }, behaviors: [] },
    },
    player: 'hero',
    rules: { lives: 3, win: { type: 'collect', entity: 'star', count: 2 } },
    scenes: [
      {
        id: 'one',
        spawns: [
          { place: 'at', entity: 'hero', x: 100, y: 100 },
          { place: 'at', entity: 'star', x: 100, y: 100 },
          { place: 'at', entity: 'star', x: 100, y: 600 },
          { place: 'at', entity: 'spike', x: 300, y: 100 },
          { place: 'at', entity: 'flag', x: 500, y: 100 },
        ],
      },
      {
        id: 'two',
        spawns: [
          { place: 'at', entity: 'hero', x: 100, y: 100 },
          { place: 'at', entity: 'star', x: 600, y: 600 },
          { place: 'at', entity: 'spike', x: 300, y: 100 },
          { place: 'at', entity: 'flag', x: 500, y: 100 },
        ],
        win: { type: 'reach-goal', entity: 'flag' },
      },
    ],
    hooks: [],
  };
}
