import { beforeAll, describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest, type Ground } from '@sparkplay/spec';
import { groundFit, groundHeight, topOfGround } from './ground-shape.js';
import { GroundWalker, loadGroundPhysics, needsGroundPhysics } from './ground.js';
import { World } from './world.js';

const SIZE = { width: 800, height: 800 };

/**
 * A 9 x 9 grid over an 800 x 800 scene (a point every 100 px): flat on the left, a gentle ramp
 * up to 60 px in the middle columns, a cliff 300 px high on the right, and a pond (no land) at
 * the bottom left.
 */
function ground(): Ground {
  const columns = 9;
  const rows = 9;
  const data: number[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      let h = 0;
      if (c >= 3 && c <= 5) h = (c - 3) * 30; // 0, 30, 60: about 17 degrees
      if (c >= 6) h = 360; // a 300 px wall from 60 to 360: far too steep
      if (r >= 7 && c <= 1) h = -1; // the pond
      data.push(h);
    }
  return { slot: 'land', heights: { columns, rows, data } };
}

function manifest(start = { x: 150, y: 400 }): GameManifest {
  return GameManifestSchema.parse({
    manifestVersion: 1,
    title: 'Hills',
    display: { view: '3d' },
    assets: { hero: { kind: 'hero' }, land: { kind: 'terrain' } },
    entities: {
      hero: { asset: 'hero', size: { width: 40, height: 40 }, behaviors: [{ type: 'top-down' }] },
    },
    player: 'hero',
    rules: { win: { type: 'survive', seconds: 60 } },
    hooks: [],
    scenes: [
      {
        id: 'hills',
        size: SIZE,
        camera: { follow: 'hero' },
        ground: ground(),
        spawns: [{ place: 'at', entity: 'hero', ...start }],
      },
    ],
  });
}

/** Holds `action` for `steps` steps; returns the hero after. */
function walk(world: World, action: string, steps: number) {
  for (let i = 0; i < steps; i++) {
    world.setInput([action]);
    world.step();
  }
  return world.player!;
}

describe('the shape of the ground', () => {
  it('blends the height between grid points, with no land where any corner is a hole', () => {
    const g = ground();
    expect(groundHeight(g, SIZE, 100, 400)).toBe(0);
    expect(groundHeight(g, SIZE, 350, 400)).toBeCloseTo(15);
    expect(groundHeight(g, SIZE, 500, 400)).toBeCloseTo(60);
    expect(groundHeight(g, SIZE, 50, 750)).toBeNull();
    expect(groundHeight(g, SIZE, -5, 400)).toBeNull();
    expect(topOfGround(g)).toBe(360);
  });

  it('fits a land model evenly into the scene, centered, its lowest point at 0', () => {
    const fit = groundFit(
      { min: { x: -1, y: -0.5, z: -0.5 }, max: { x: 1, y: 0.3, z: 0.5 } },
      { width: 800, height: 600 },
    );
    // 2 wide and 1 deep: the width limits the scale.
    expect(fit.scale).toBe(400);
    expect(fit.offsetX).toBe(400);
    expect(fit.offsetY).toBe(300);
    expect(fit.offsetHeight).toBe(200);
  });

  it('checks the data matches the grid', () => {
    const bad = { ...ground(), heights: { columns: 3, rows: 3, data: [0, 0] } };
    const scene = { ...manifest().scenes[0]!, ground: bad };
    expect(() => GameManifestSchema.parse({ ...manifest(), scenes: [scene] })).toThrow(
      /columns x rows/,
    );
  });
});

describe('walking on a shaped ground (Rapier)', () => {
  beforeAll(async () => {
    await loadGroundPhysics();
  });

  it('walks up a gentle ramp and stands on top', () => {
    const world = new World(manifest(), { seed: 1 });
    const hero = walk(world, 'right', 90);
    expect(hero.x).toBeGreaterThan(450);
    expect(hero.x).toBeLessThan(600);
    expect(hero.z).toBeGreaterThan(40);
    expect(hero.z).toBeLessThan(70);
  });

  it("can't climb a cliff", () => {
    const world = new World(manifest({ x: 500, y: 400 }), { seed: 1 });
    const hero = walk(world, 'right', 120);
    expect(hero.x).toBeLessThan(600);
    expect(hero.z!).toBeLessThan(90);
  });

  it("can't walk into a pond", () => {
    const world = new World(manifest({ x: 150, y: 600 }), { seed: 1 });
    const hero = walk(world, 'down', 120);
    expect(hero.y).toBeLessThan(700);
  });

  it('plays the same every time from the same seed and inputs', () => {
    const run = () => {
      const world = new World(manifest(), { seed: 7 });
      walk(world, 'right', 40);
      walk(world, 'up', 20);
      walk(world, 'right', 60);
      const hero = world.player!;
      return [hero.x, hero.y, hero.z];
    };
    expect(run()).toEqual(run());
  });

  it("says what's needed when Rapier isn't loaded, and knows which games need it", () => {
    expect(needsGroundPhysics(manifest())).toBe(true);
    expect(needsGroundPhysics({ scenes: [{}] })).toBe(false);
    const walker = new GroundWalker(
      ground(),
      SIZE,
      { x: 100, y: 100, width: 40, height: 40 },
      1 / 60,
    );
    expect(walker.height).toBe(0);
    walker.dispose();
  });
});
