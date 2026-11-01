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
