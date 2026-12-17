/**
 * Pup Park 3D: the example of the "just-play" win rule (no winning). The park goes on: coins keep
 * appearing for points, the pup follows, and nothing ends the game by itself.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { hudModel, loadGroundPhysics, loadManifest, World } from '@sparkplay/sdk/headless';
import manifestJson from './manifest.json';
import { scripts } from './scripts';

const manifest = loadManifest(manifestJson);
const newGame = () => new World(manifest, { seed: 1, scripts });

/** Holds `actions` for `seconds`. */
function hold(world: World, actions: string[], seconds: number) {
  for (let i = 0; i < seconds * 60; i++) {
    world.setInput(actions);
    world.step();
  }
  return world.player!;
}

describe('Pup Park 3D', () => {
  beforeAll(async () => {
    await loadGroundPhysics();
  });

  it('has no winning and no time limit', () => {
    expect(manifest.rules.win).toEqual({ type: 'just-play' });
    expect(manifest.rules.timeLimit).toBeUndefined();
    expect(manifest.rules.lives).toBeUndefined();
  });

  it('keeps going with nobody playing', () => {
    const world = newGame();
    hold(world, [], 120);
    expect(world.status).toBe('playing');
  });

  it('keeps going after every coin there is has been picked up, and more appear', () => {
    const world = newGame();
    let picked = 0;
    for (let i = 0; i < 60 * 90; i++) {
      if (i % 30 === 0) {
        const coin = world.liveEntities.find((e) => e.entity === 'star');
        if (coin) {
          world.teleportPlayer(coin.x, coin.y);
          picked++;
        }
      }
      world.step();
    }
    expect(world.status).toBe('playing');
    // More than were placed at the start: the coin maker keeps adding them.
    expect(world.getState().collected.star ?? 0).toBeGreaterThan(6);
    expect(world.getState().score).toBeGreaterThan(6);
    expect(picked).toBeGreaterThan(6);
  });

  it('shows the score but no goal or countdown', () => {
    const world = newGame();
    hold(world, ['up'], 2);
    const hud = hudModel(world.getState(), manifest);
    expect(hud.goal).toBeNull();
    expect(hud.timer).toBeNull();
    expect(hud.end).toBeNull();
  });

  it('has a pup that follows the hero', () => {
    const world = newGame();
    const hero = hold(world, ['up'], 4);
    const pup = world.liveEntities.find((e) => e.entity === 'pup')!;
    expect(Math.hypot(pup.x - hero.x, pup.y - hero.y)).toBeLessThan(200);
  });
});
