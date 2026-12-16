/** Bunny Garden Dash, played headless: winnable by dragging, losable to hedgehogs. */
import { describe, expect, it } from 'vitest';
import { loadManifest, World } from '@sparkplay/sdk/headless';
import manifestJson from './manifest.json';

const manifest = loadManifest(manifestJson);
const carrots = (w: World) => w.getState().entities.filter((e) => e.entity === 'carrot');

describe('Bunny Garden Dash', () => {
  it('can be won by dragging the bunny to carrots (input only)', () => {
    const w = new World(manifest, { seed: 5 });
    w.setCheat('invincible', true);
    for (let i = 0; i < 60 * 240 && w.status === 'playing'; i++) {
      const bunny = w.player!;
      const target = carrots(w).sort(
        (a, b) =>
          Math.hypot(a.x - bunny.x, a.y - bunny.y) - Math.hypot(b.x - bunny.x, b.y - bunny.y),
      )[0];
      // Hold a finger on the nearest carrot (the camera doesn't scroll here: screen = world).
      w.setInput(target ? ['primary'] : [], target ? { x: target.x, y: target.y } : null);
      w.step();
    }
    expect(w.getState()).toMatchObject({ status: 'won', collected: { carrot: 20 } });
    expect(w.getState().time).toBeGreaterThan(15);
  });

  it('is lost by running into hedgehogs', () => {
    const w = new World(manifest, { seed: 5 });
    for (let i = 0; i < 3; i++) {
      const hog = w.getState().entities.find((e) => e.entity === 'hedgehog')!;
      w.teleportPlayer(hog.x, hog.y);
      w.step();
      w.teleportPlayer(650, 1200);
      for (let s = 0; s < 130; s++) w.step();
    }
    expect(w.getState()).toMatchObject({ status: 'lost', loseReason: 'out-of-lives' });
  });

  it('a hedgehog pushes the bunny away: one bump costs one life, not all three', () => {
    const w = new World(manifest, { seed: 5 });
    const hog = w.getState().entities.find((e) => e.entity === 'hedgehog')!;
    w.teleportPlayer(hog.x, hog.y + 10);
    w.step();
    expect(w.getState().lives).toBe(2);
    for (let s = 0; s < 20; s++) w.step();
    const bunny = w.player!;
    const now = w.getState().entities.find((e) => e.id === hog.id)!;
    expect(Math.hypot(bunny.x - now.x, bunny.y - now.y)).toBeGreaterThan(
      (Math.max(bunny.width, bunny.height) + Math.max(now.width, now.height)) / 2,
    );
  });

  it('the clover is a magnet power-up', () => {
    const w = new World(manifest, { seed: 5 });
    w.teleportPlayer(600, 320);
    w.step();
    expect(w.getState().powerUps).toEqual({ magnet: 8 });
  });
});
