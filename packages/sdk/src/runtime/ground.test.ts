import { beforeAll, describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest, type Ground } from '@sparkplay/spec';
import {
  footprintBase,
  footprintTop,
  groundFit,
  groundHeight,
  regionAt,
  topOfGround,
} from './ground-shape.js';
import { GroundWalker, loadGroundPhysics, needsGroundPhysics, type StandingBox } from './ground.js';
import { insideScenery, sceneryPost, scatterSites } from './scatter.js';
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

/**
 * An expansive world: a 400 x 400 island (land 40 px high, its rim no land) in the middle of a
 * 2000 x 2000 scene, with gentle ground around it rising to meet the island.
 */
function expanse(): { ground: Ground; size: { width: number; height: number } } {
  const land: number[] = [];
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++) land.push(r === 0 || c === 0 || r === 4 || c === 4 ? -1 : 40);
  const around: number[] = [];
  for (let r = 0; r < 21; r++)
    for (let c = 0; c < 21; c++) {
      // A gentle rise toward the island in the middle (at most 40 px).
      const d = Math.hypot(c - 10, r - 10);
      around.push(Math.max(0, 40 - d * 6));
    }
  return {
    size: { width: 2000, height: 2000 },
    ground: {
      slot: 'land',
      heights: { columns: 5, rows: 5, data: land },
      area: { x: 800, y: 800, width: 400, height: 400 },
      around: { columns: 21, rows: 21, data: around },
    },
  };
}

describe('an expansive world: the land in the middle, ground all around', () => {
  beforeAll(async () => {
    await loadGroundPhysics();
  });

  it('is the land inside its area and the ground around it elsewhere', () => {
    const { ground: g, size } = expanse();
    expect(groundHeight(g, size, 1000, 1000)).toBe(40);
    // Off the island's rim (no land there) and far out, the ground around.
    expect(groundHeight(g, size, 810, 1000)).toBeCloseTo(28.6, 1);
    expect(groundHeight(g, size, 100, 100)).toBe(0);
    expect(topOfGround(g)).toBe(40);
  });

  it('lets the hero walk off the island and far out into the world', () => {
    const { ground: g, size } = expanse();
    const base = manifest();
    const game = GameManifestSchema.parse({
      ...base,
      scenes: [
        {
          ...base.scenes[0]!,
          size,
          ground: g,
          spawns: [{ place: 'at', entity: 'hero', x: 1000, y: 1000 }],
        },
      ],
    });
    const world = new World(game, { seed: 1 });
    const hero = walk(world, 'left', 360);
    expect(hero.x).toBeLessThan(400);
    expect(hero.z).toBeLessThan(10);
  });
});

describe('endless ground: made from a seed wherever the hero goes', () => {
  beforeAll(async () => {
    await loadGroundPhysics();
  });

  /** A 400 x 400 island in the middle of a world 400,000 pixels across, endless ground around. */
  function endless(): { ground: Ground; size: { width: number; height: number } } {
    const land: number[] = [];
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 5; c++) land.push(r === 0 || c === 0 || r === 4 || c === 4 ? -1 : 40);
    return {
      size: { width: 400_000, height: 400_000 },
      ground: {
        slot: 'land',
        heights: { columns: 5, rows: 5, data: land },
        area: { x: 199_800, y: 199_800, width: 400, height: 400 },
        endless: { seed: 7 },
      },
    };
  }

  it('has ground everywhere in the world, the same every time, rising to meet the land', () => {
    const { ground: g, size } = endless();
    expect(groundHeight(g, size, 200_000, 200_000)).toBe(40);
    const far = groundHeight(g, size, 10_000, 390_000)!;
    expect(far).toBeGreaterThanOrEqual(0);
    expect(far).toBeLessThan(160);
    expect(groundHeight(g, size, 10_000, 390_000)).toBe(far);
    // Just off the island's rim the ground is near the island's height (walkable off it).
    expect(groundHeight(g, size, 199_810, 200_000)!).toBeGreaterThan(30);
    expect(groundHeight(g, size, -5, 100)).toBeNull();
  });

  it('lets the hero walk off the island and on and on, and replays exactly', () => {
    const { ground: g, size } = endless();
    const base = manifest();
    const game = GameManifestSchema.parse({
      ...base,
      scenes: [
        {
          ...base.scenes[0]!,
          size,
          ground: g,
          spawns: [{ place: 'at', entity: 'hero', x: 200_000, y: 200_000 }],
        },
      ],
    });
    const run = () => {
      const world = new World(game, { seed: 3 });
      walk(world, 'left', 60 * 30);
      const hero = world.player!;
      return [Math.round(hero.x), Math.round(hero.y), Math.round(hero.z ?? 0)];
    };
    // Standing still far out in the world, the hero stays exactly where it is (it drifted a
    // fraction of a pixel, and a game's "hasn't moved" check failed in the full run).
    const still = new World(game, { seed: 1 });
    for (let i = 0; i < 30; i++) still.step();
    expect(still.player!.x).toBe(200_000);
    expect(still.player!.y).toBe(200_000);
    const [x, , z] = run();
    // Far past the 9 chunks it started with: new ground was made as it went.
    expect(x).toBeLessThan(200_000 - 4000);
    expect(z).toBeLessThan(200);
    expect(run()).toEqual(run());
  });
});

describe('regions of endless ground', () => {
  it('are big patches the seed picks, the same every time, and every region turns up', () => {
    const seen = new Set<number>();
    let changes = 0;
    let last = regionAt(0, 0, 7);
    for (let x = 0; x < 200_000; x += 500) {
      const r = regionAt(x, 50_000, 7);
      seen.add(r);
      if (r !== last) changes++;
      last = r;
      expect(regionAt(x, 50_000, 7)).toBe(r);
    }
    expect([...seen].sort()).toEqual([0, 1, 2]);
    // Patches thousands of pixels across: across 200,000 pixels it changes far less than every step.
    expect(changes).toBeLessThan(80);
    expect(changes).toBeGreaterThan(5);
  });
});

describe('scenery you bump into (walk-around worlds)', () => {
  beforeAll(async () => {
    await loadGroundPhysics();
  });

  /** Flat endless ground with one kind of scenery, `size` pixels tall. */
  function world(size: number, start: { x: number; y: number }) {
    const land = Array.from({ length: 25 }, () => 0);
    const base = manifest();
    const g: Ground = {
      slot: 'land',
      heights: { columns: 5, rows: 5, data: land },
      area: { x: 49_800, y: 49_800, width: 400, height: 400 },
      endless: { seed: 7, scatter: [{ slot: 'land', spacing: 600, size }] },
    };
    const scene = { width: 100_000, height: 100_000 };
    const game = GameManifestSchema.parse({
      ...base,
      scenes: [
        {
          ...base.scenes[0]!,
          size: scene,
          ground: g,
          spawns: [{ place: 'at', entity: 'hero', ...start }],
        },
      ],
    });
    return { game, g, scene };
  }

  /** A piece of scenery far from the land, and a start 400 px to its right. */
  function target(size: number) {
    const probe = world(size, { x: 50_000, y: 50_000 });
    const site = scatterSites(probe.g, probe.scene, probe.g.endless!.scatter![0]!, 0, undefined, {
      x: 30_000,
      y: 30_000,
      width: 1200,
      height: 1200,
    })[0]!;
    return { site, ...world(size, { x: site.x + 400, y: site.y }) };
  }

  it('stops the hero at a tree it walks into, where the tree is drawn', () => {
    const { site, game, g } = target(200);
    const post = sceneryPost(g.endless!.scatter![0]!, site)!;
    expect(post.radius).toBeGreaterThan(20);
    const hero = walk(new World(game, { seed: 1 }), 'left', 150);
    expect(hero.x - site.x).toBeGreaterThan(post.radius);
    expect(hero.x - site.x).toBeLessThan(post.radius + hero.width);
  });

  it('walks through flowers and grass (small scenery)', () => {
    const { site, game, g } = target(30);
    expect(sceneryPost(g.endless!.scatter![0]!, site)).toBeUndefined();
    const hero = walk(new World(game, { seed: 1 }), 'left', 150);
    expect(hero.x).toBeLessThan(site.x - 100);
  });
});

describe('solid things on a walk-around ground (a crate you can stand on)', () => {
  beforeAll(async () => {
    await loadGroundPhysics();
  });

  const HERO = { width: 60, height: 60 };
  /** A walker on the test ground at (x, y), and a walk that moves it `dx` a step. */
  function walker(x: number, y: number) {
    const w = new GroundWalker(ground(), SIZE, { x, y, ...HERO }, 1 / 60);
    let at = { x, y, z: 0 };
    const go = (dx: number, dy: number, steps: number, boxes: StandingBox[]) => {
      for (let i = 0; i < steps; i++) at = w.move(at, { x: at.x + dx, y: at.y + dy }, boxes);
      return at;
    };
    return { w, go };
  }
  const crate = (x: number, y: number, tall = 128): StandingBox => ({
    id: 1,
    x,
    y,
    width: 64,
    depth: 64,
    tall,
  });

  it('stops the hero at its side, where it is drawn', () => {
    const { go } = walker(100, 400);
    const at = go(4, 0, 40, [crate(200, 400)]);
    // The crate's left side is at 168; the hero's capsule is 24 px round.
    expect(at.x).toBeGreaterThan(168 - 30);
    expect(at.x).toBeLessThan(168 - 20);
    expect(at.z).toBeLessThan(5);
  });

  it('lets the hero walk up onto a low one and along its top', () => {
    const { go } = walker(100, 400);
    const at = go(4, 0, 25, [crate(200, 400, 10)]);
    expect(at.x).toBeGreaterThan(180);
    expect(at.z).toBeGreaterThan(8);
    expect(at.z).toBeLessThan(14);
  });

  it('holds the hero up on its top, and lets it fall off the edge', () => {
    const { w, go } = walker(100, 400);
    const box = crate(200, 400);
    go(0, 0, 1, [box]);
    // A script puts the hero on the crate: it stands on its top.
    const top = w.move({ x: 200, y: 400 }, { x: 200, y: 400 }, [box]);
    expect(top.z).toBeGreaterThan(125);
    expect(top.z).toBeLessThan(132);
    let at = top;
    for (let i = 0; i < 4; i++) at = w.move(at, { x: at.x + 4, y: at.y }, [box]);
    expect(at.z).toBeGreaterThan(125);
    // Off the edge, down to the ground.
    for (let i = 0; i < 20; i++) at = w.move(at, { x: at.x + 4, y: at.y }, [box]);
    for (let i = 0; i < 20; i++) at = w.move(at, at, [box]);
    expect(at.x).toBeGreaterThan(260);
    expect(at.z).toBeLessThan(5);
  });

  it("doesn't trap a hero it appears on top of: solid once the hero is clear", () => {
    const { go } = walker(200, 400);
    const box = crate(200, 400);
    const out = go(4, 0, 30, [box]);
    expect(out.x).toBeGreaterThan(290);
    const back = go(-4, 0, 40, [box]);
    expect(back.x).toBeGreaterThan(232 + 20);
  });

  it('is gone when its entity is gone, and moves with it', () => {
    const { go } = walker(100, 400);
    go(4, 0, 40, [crate(200, 400)]);
    expect(go(4, 0, 40, []).x).toBeGreaterThan(250);
    const { go: go2 } = walker(100, 400);
    go2(0, 0, 1, [crate(200, 400)]);
    expect(go2(4, 0, 40, [crate(200, 600)]).x).toBeGreaterThan(250);
  });

  it('sits on the lowest ground under it, so it never floats off a slope', () => {
    // Across the ramp (0 at x 300, 30 at x 400): its low side is on the ground.
    expect(footprintBase(ground(), SIZE, { x: 350, y: 400, width: 100, depth: 64 })).toBeCloseTo(0);
    // Its high side: where a path over the ramp reaches up to.
    expect(footprintTop(ground(), SIZE, { x: 350, y: 400, width: 100, depth: 64 })).toBeCloseTo(30);
    expect(groundHeight(ground(), SIZE, 350, 400)).toBeCloseTo(15);
  });

  it('is a solid entity in a walk-around game, as tall as the view draws it', () => {
    const base = manifest({ x: 100, y: 400 });
    const game = GameManifestSchema.parse({
      ...base,
      assets: { ...base.assets, crate: { kind: 'terrain' } },
      entities: {
        ...base.entities,
        crate: { asset: 'crate', size: { width: 64, height: 64 }, behaviors: [{ type: 'solid' }] },
      },
      scenes: [
        {
          ...base.scenes[0]!,
          spawns: [...base.scenes[0]!.spawns, { place: 'at', entity: 'crate', x: 200, y: 400 }],
        },
      ],
    });
    const world = new World(game, { seed: 1 });
    const hero = walk(world, 'right', 60);
    expect(hero.x).toBeLessThan(168 - 20);
  });
});

describe('things to collect stay out of solid scenery', () => {
  it("knows a spot inside a house's post, and one clear of it", () => {
    const g: Ground = {
      slot: 'land',
      heights: { columns: 2, rows: 2, data: [0, 0, 0, 0] },
      area: { x: 0, y: 0, width: 100, height: 100 },
      endless: { seed: 3, scatter: [{ slot: 'house', spacing: 900, size: 190 }] },
    };
    const scene = { width: 20_000, height: 20_000 };
    const field = g.endless!.scatter![0]!;
    const site = scatterSites(g, scene, field, 0, undefined, {
      x: 5000,
      y: 5000,
      width: 2000,
      height: 2000,
    })[0]!;
    const post = sceneryPost(field, site)!;
    expect(insideScenery(g, scene, undefined, site.x, site.y, 0)).toBe(true);
    expect(insideScenery(g, scene, undefined, site.x + post.radius + 10, site.y, 20)).toBe(true);
    expect(insideScenery(g, scene, undefined, site.x + post.radius + 30, site.y, 20)).toBe(false);
  });
});
