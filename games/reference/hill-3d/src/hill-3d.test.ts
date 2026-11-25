/** Hill Hike 3D: the example of a shaped ground (`scene.ground`), walked with Rapier. */
import { beforeAll, describe, expect, it } from 'vitest';
import { loadGroundPhysics, loadManifest, World } from '@sparkplay/sdk/headless';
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

describe('Hill Hike 3D', () => {
  beforeAll(async () => {
    await loadGroundPhysics();
  });

  it('has a shaped ground: a hill and a pond, drawn from its heights', () => {
    const ground = manifest.scenes[0]!.ground!;
    expect(ground.heights.columns * ground.heights.rows).toBe(ground.heights.data.length);
    expect(Math.max(...ground.heights.data)).toBe(120);
    expect(ground.heights.data).toContain(-1);
  });

  it('climbs the hill by its ramp and collects the star on top', () => {
    const world = newGame();
    const hero = hold(world, ['up'], 4);
    expect(hero.y).toBeLessThan(480);
    expect(hero.z).toBeGreaterThan(100);
    expect(world.getState().collected.star).toBeGreaterThanOrEqual(1);
  });

  it("can't climb the hill's steep side", () => {
    const world = newGame();
    hold(world, ['right'], 0.6);
    const hero = hold(world, ['up'], 2.5);
    // Past the hill to its right, then up the meadow: never up on the plateau.
    expect(hero.z ?? 0).toBeLessThan(20);
    const side = newGame();
    hold(side, ['left'], 0.4);
    const blocked = hold(side, ['up'], 4);
    expect(blocked.z ?? 0).toBeLessThan(60);
  });

  it("can't walk into the pond", () => {
    const world = newGame();
    hold(world, ['left'], 1.5);
    expect(hold(world, ['up'], 2).y).toBeGreaterThan(1060);
  });
});
