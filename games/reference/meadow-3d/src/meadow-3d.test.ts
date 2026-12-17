/** Meadow Hop 3D: Fox Forest's level as a 3D game. Same world rules; drawn with 3D models. */
import { describe, expect, it } from 'vitest';
import { loadManifest, World } from '@sparkplay/sdk/headless';
import { resolveAssets } from '../../../../packages/sdk/src/assets/asset-pack.js';
import assets from './asset-pack.json';
import manifestJson from './manifest.json';
import { scripts } from './scripts';

const manifest = loadManifest(manifestJson);
const newGame = () => new World(manifest, { seed: 1, scripts });

describe('Meadow Hop 3D', () => {
  it('is a 3D game whose models fill the hero, enemy, items and ground', () => {
    expect(manifest.display?.view).toBe('3d');
    const models = resolveAssets(manifest, assets).filter((s) => s.source === 'model');
    expect(models.map((s) => s.slot).sort()).toEqual([
      'blob',
      'branch',
      'bunny',
      'coin',
      'dirt',
      'flag',
      'hero',
    ]);
  });

  it('has a far painting behind the level: its first background layer is a picture', () => {
    // The example of pictures in 3D games (a world's look drawn from a picture).
    const trees = resolveAssets(manifest, assets).find((s) => s.slot === 'trees');
    expect(trees).toMatchObject({ source: 'image', url: 'pictures/meadow-backdrop.jpg' });
    expect(manifest.scenes[0]!.background![0]!.slot).toBe('trees');
  });

  it('a bot that runs right and jumps over blobs reaches the flag', () => {
    const w = newGame();
    for (let i = 0; i < 60 * 90 && w.status === 'playing'; i++) {
      const hero = w.player!;
      const blob = w
        .getState()
        .entities.filter((e) => e.entity === 'blob' && e.x > hero.x)
        .sort((a, b) => a.x - b.x)[0];
      const near = blob !== undefined && blob.x - hero.x < 170;
      w.setInput(near && w.getState().grounded ? ['right', 'up'] : ['right']);
      w.step();
    }
    expect(w.getState().status).toBe('won');
  });

  it('has a pet bunny that follows the hero along the ground (the follow block)', () => {
    const w = newGame();
    for (let i = 0; i < 60 * 2; i++) {
      w.setInput(['right']);
      w.step();
    }
    const hero = w.player!;
    const bunny = w.liveEntities.find((e) => e.entity === 'bunny')!;
    expect(bunny.x).toBeLessThan(hero.x);
    expect(hero.x - bunny.x).toBeLessThan(200);
    // On the ground: its feet where the hero's are when it stands.
    expect(bunny.y + bunny.height / 2).toBeCloseTo(hero.y + hero.height / 2, -1);
  });
});
