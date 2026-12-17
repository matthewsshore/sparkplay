import { describe, expect, it } from 'vitest';
import { groundHeight, insideScenery } from '@sparkplay/sdk/headless';
import { ENDLESS_SIZE, GameManifestSchema, type GameManifest, type Ground } from '@sparkplay/spec';
import {
  EXPANSE,
  expanse,
  endlessWorld,
  LAND_SLOT,
  SCENERY_SIZES,
  SCENERY_TRIANGLES,
  walkableArea,
  withGround,
  type PreparedLand,
} from './ground-layout.js';

/** A round island 1600 x 1200 (a point every 50 px): flat at 100, with a steep tower on it. */
function island(): PreparedLand {
  const size = { width: 1600, height: 1200 };
  const columns = 33;
  const rows = 25;
  const data: number[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const x = (c * size.width) / (columns - 1);
      const y = (r * size.height) / (rows - 1);
      const inside = Math.hypot((x - 800) / 700, (y - 600) / 500) <= 1;
      const tower = Math.hypot(x - 800, y - 300) < 60;
      data.push(!inside ? -1 : tower ? 600 : 100);
    }
  const ground: Ground = { slot: LAND_SLOT, heights: { columns, rows, data } };
  return { file: 'land.glb', size, ground };
}

/** A walk-around 3D game written for a 720 x 1280 portrait screen. */
function game(): GameManifest {
  return GameManifestSchema.parse({
    manifestVersion: 1,
    title: 'Candy Walk',
    display: { view: '3d' },
    assets: {
      robot: { kind: 'hero' },
      unicorn: { kind: 'hero' },
      candy: { kind: 'collectible' },
      bee: { kind: 'enemy' },
      tree: { kind: 'terrain' },
    },
    entities: {
      robot: { asset: 'robot', behaviors: [{ type: 'top-down' }] },
      unicorn: { asset: 'unicorn', behaviors: [] },
      candy: { asset: 'candy', behaviors: [{ type: 'collectible' }] },
      bee: { asset: 'bee', behaviors: [{ type: 'hazard', effect: 'lose-life' }] },
      tree: { asset: 'tree', behaviors: [] },
    },
    player: 'robot',
    rules: { win: { type: 'collect', entity: 'candy', count: 5 }, lives: 3 },
    scenes: [
      {
        id: 'island',
        spawns: [
          { place: 'at', entity: 'robot', x: 360, y: 1180 },
          { place: 'at', entity: 'unicorn', x: 360, y: 1240 },
          { place: 'at', entity: 'candy', x: 100, y: 200 },
          { place: 'at', entity: 'candy', x: 620, y: 200 },
          { place: 'scatter', entity: 'candy', count: 3 },
          { place: 'at', entity: 'bee', x: 360, y: 1100 },
          { place: 'at', entity: 'tree', x: 50, y: 50 },
        ],
      },
    ],
    hooks: [],
  });
}

describe('a game laid out on its land', () => {
  it("moves spawners' areas onto the land with the rest of the level", () => {
    const land = island();
    const base = game();
    const shooter: GameManifest = {
      ...base,
      entities: {
        ...base.entities,
        sprouter: {
          behaviors: [
            {
              type: 'spawner',
              entity: 'bee',
              every: 3,
              max: 8,
              area: { x: 140, y: 240, width: 400, height: 600 },
            },
          ],
        },
      },
    };
    const laid = withGround(shooter, land);
    const spawner = laid.entities.sprouter!.behaviors[0]!;
    if (spawner.type !== 'spawner' || !spawner.area) throw new Error('no spawner area');
    const { inner } = walkableArea(land.ground, land.size);
    const xs = inner.map((p) => p.x);
    const ys = inner.map((p) => p.y);
    // Inside the walkable land, where the hero is: not the corner the coder wrote it for.
    expect(spawner.area.x).toBeGreaterThanOrEqual(Math.min(...xs));
    expect(spawner.area.y).toBeGreaterThanOrEqual(Math.min(...ys));
    expect(spawner.area.x + spawner.area.width).toBeLessThanOrEqual(Math.max(...xs) + 1);
    expect(spawner.area.y + spawner.area.height).toBeLessThanOrEqual(Math.max(...ys) + 1);
    expect(GameManifestSchema.safeParse(laid).success).toBe(true);
  });

  it('finds the land the hero can walk (not up the steep tower)', () => {
    const land = island();
    const { points, inner } = walkableArea(land.ground, land.size);
    expect(points.length).toBeGreaterThan(200);
    expect(inner.length).toBeLessThan(points.length);
    expect(points.every((p) => Math.hypot(p.x - 800, p.y - 300) >= 60)).toBe(true);
  });

  it('starts the hero at the front middle, moves everything onto the land, drops decorations', () => {
    const land = island();
    const laid = withGround(game(), land);
    expect(GameManifestSchema.safeParse(laid).success).toBe(true);
    const scene = laid.scenes[0]!;
    expect(scene.size).toEqual(land.size);
    expect(scene.ground).toBe(land.ground);
    expect(scene.camera).toEqual({ follow: 'robot' });
    expect(laid.assets[LAND_SLOT]).toEqual({ kind: 'terrain' });
    const at = (entity: string) =>
      scene.spawns.filter(
        (s): s is Extract<typeof s, { place: 'at' }> => s.entity === entity && s.place === 'at',
      );
    const [robot] = at('robot');
    // The front (bottom) of the island, toward the middle.
    expect(Math.abs(robot!.x - 800)).toBeLessThan(300);
    expect(robot!.y).toBeGreaterThan(900);
    // Every candy (the scattered ones too) is on the land; nothing is left to chance.
    expect(scene.spawns.every((s) => s.place === 'at')).toBe(true);
    expect(at('candy')).toHaveLength(5);
    for (const s of at('candy').concat(at('bee'), at('unicorn')))
      expect(groundHeight(land.ground, land.size, s.x, s.y)).toBe(100);
    // The bee is kept away from the start; the pet stays next to the hero.
    const [bee] = at('bee');
    expect(Math.hypot(bee!.x - robot!.x, bee!.y - robot!.y)).toBeGreaterThanOrEqual(260);
    const [pet] = at('unicorn');
    expect(Math.hypot(pet!.x - robot!.x, pet!.y - robot!.y)).toBeLessThan(150);
    // The decoration is left out: the land model shows the scenery.
    expect(at('tree')).toHaveLength(0);
  });

  it("dresses the land with the world's own things, a few of each, behind the start", () => {
    const land = island();
    const laid = withGround(game(), land, [
      { name: 'lollipop tree', size: 'medium' },
      { name: 'Gumdrop Bush', size: 'small' },
      { name: 'cupcake castle', size: 'large' },
      'tree',
      '!!',
    ]);
    expect(GameManifestSchema.safeParse(laid).success).toBe(true);
    // A name the game already uses ("tree") gets its own slot; one with no letters is skipped.
    // Each kind drawn at its size: landmarks big, little things small.
    expect(laid.entities['lollipop-tree']).toEqual({
      asset: 'lollipop-tree',
      size: { width: 100, height: 100 },
      behaviors: [],
    });
    // A landmark is left to the land model (it shows the picture's landmarks already).
    expect(laid.entities['cupcake-castle']).toBeUndefined();
    expect(laid.entities['gumdrop-bush']?.size).toEqual({ width: 40, height: 40 });
    expect(laid.assets['gumdrop-bush']).toEqual({ kind: 'terrain' });
    expect(laid.entities['tree-2']).toBeDefined();
    const scene = laid.scenes[0]!;
    const at = (entity: string) =>
      scene.spawns.filter(
        (s): s is Extract<typeof s, { place: 'at' }> => s.entity === entity && s.place === 'at',
      );
    const [robot] = at('robot');
    const scenery = ['lollipop-tree', 'gumdrop-bush', 'tree-2'].flatMap(at);
    expect(scenery.length).toBeGreaterThan(3);
    // A couple of each: trees and little things.
    expect(at('lollipop-tree')).toHaveLength(2);
    expect(at('gumdrop-bush')).toHaveLength(2);
    for (const s of scenery) {
      expect(s.y).toBeLessThan(robot!.y);
      expect(Math.hypot(s.x - robot!.x, s.y - robot!.y)).toBeGreaterThanOrEqual(200);
      expect(groundHeight(land.ground, land.size, s.x, s.y)).toBe(100);
    }
  });

  it('keeps all the scenery within its triangle budget', () => {
    const land = island();
    const kinds = Array.from({ length: 30 }, (_, i) => ({
      name: `rock ${String.fromCharCode(97 + i)}`,
      size: 'medium' as const,
    }));
    const laid = withGround(game(), land, kinds);
    const placed = laid.scenes[0]!.spawns.filter((s) => s.entity.startsWith('rock-'));
    expect(placed.length * SCENERY_SIZES.medium.triangles).toBeLessThanOrEqual(SCENERY_TRIANGLES);
    expect(placed.length).toBeGreaterThan(5);
  });

  it('an expansive world: the land in the middle of a big scene, the game spread all around', () => {
    const small = island();
    const land: PreparedLand = { file: small.file, ...expanse(small.ground, small.size) };
    expect(land.size).toEqual({ width: 1600 * EXPANSE, height: 1200 * EXPANSE });
    const laid = withGround(game(), land, [{ name: 'lollipop tree', size: 'medium' }]);
    expect(GameManifestSchema.safeParse(laid).success).toBe(true);
    const scene = laid.scenes[0]!;
    expect(scene.size).toEqual(land.size);
    expect(scene.ground?.area).toEqual({ x: 2400, y: 1800, width: 1600, height: 1200 });
    const at = (entity: string) =>
      scene.spawns.filter(
        (s): s is Extract<typeof s, { place: 'at' }> => s.entity === entity && s.place === 'at',
      );
    const area = scene.ground!.area!;
    const onLand = (s: { x: number; y: number }) =>
      s.x >= area.x && s.x <= area.x + area.width && s.y >= area.y && s.y <= area.y + area.height;
    // The hero starts on the land; the candies spread past it, over the ground around.
    expect(onLand(at('robot')[0]!)).toBe(true);
    expect(at('candy').some((s) => !onLand(s))).toBe(true);
    // The coder's decoration (a tree) becomes a field scattered over the ground around (the
    // view draws as many as the world needs), and so do the world's things meant for it.
    expect(at('tree')).toHaveLength(0);
    const fields = scene.ground!.around!.scatter!;
    expect(fields.find((f) => f.slot === 'tree')).toMatchObject({ spacing: 700 });
    const out = withGround(game(), land, [{ name: 'rock', size: 'large', outsideOnly: true }]);
    expect(out.scenes[0]!.ground!.around!.scatter).toContainEqual({
      slot: 'rock',
      spacing: Math.round(2600 * 1.6),
      size: 190,
    });
    expect(out.assets['rock']).toEqual({ kind: 'terrain' });
    // The ground around rises to meet the land's rim, and climbs at the world's border.
    const g = scene.ground!;
    expect(groundHeight(g, land.size, area.x + 800, area.y + 600)).toBe(100);
    const justOff = groundHeight(g, land.size, area.x + 800, area.y + 1150);
    expect(justOff).toBeGreaterThan(40);
    expect(groundHeight(g, land.size, 50, 50)!).toBeGreaterThan(600);
    // More candies keep appearing ahead of the hero (it starts at the hero).
    expect(laid.entities['more-candy']?.behaviors[0]).toMatchObject({
      type: 'spawner',
      entity: 'candy',
      around: { min: 350, max: 900 },
    });
    expect(at('more-candy')).toHaveLength(1);
    // Every thing placed stands on ground.
    for (const s of scene.spawns)
      if (s.place === 'at') expect(groundHeight(g, land.size, s.x, s.y)).not.toBeNull();
  });

  it('an endless world: the land in the middle of ground with no end, the game laid out near it', () => {
    const small = island();
    const land: PreparedLand = { file: small.file, ...endlessWorld(small.ground, small.size) };
    expect(land.size).toEqual({ width: ENDLESS_SIZE, height: ENDLESS_SIZE });
    const laid = withGround(game(), land, [{ name: 'rock', size: 'large', outsideOnly: true }]);
    expect(GameManifestSchema.safeParse(laid).success).toBe(true);
    const scene = laid.scenes[0]!;
    const g = scene.ground!;
    // Nothing stored for the ground around: a seed, and the scenery scattered over it.
    expect(g.around).toBeUndefined();
    expect(g.endless?.seed).toBeTypeOf('number');
    // A big thing is a landmark: a little group of them far apart.
    expect(g.endless?.scatter).toContainEqual(
      expect.objectContaining({ slot: 'rock', cluster: 3, spacing: 5200 }),
    );
    // The packs' kinds take turns across the regions, so the world changes as the hero walks.
    const regions = withGround(game(), land, [
      { name: 'bush', size: 'small', outsideOnly: true, light: true },
      { name: 'cactus', size: 'small', outsideOnly: true, light: true },
    ]).scenes[0]!.ground!.endless!.scatter!;
    expect(regions.find((f) => f.slot === 'bush')?.region).toBe(0);
    expect(regions.find((f) => f.slot === 'cactus')?.region).toBe(1);
    // The same land always gets the same hills.
    expect(endlessWorld(small.ground, small.size).ground.endless).toEqual({
      seed: g.endless!.seed,
    });
    // The game is laid out near the land, on ground, and more keeps appearing ahead.
    const area = g.area!;
    for (const s of scene.spawns)
      if (s.place === 'at') {
        expect(groundHeight(g, land.size, s.x, s.y)).not.toBeNull();
        expect(Math.abs(s.x - (area.x + area.width / 2))).toBeLessThan(8000);
      }
    expect(laid.entities['more-candy']).toBeDefined();
    // The game file stays small: no grid of heights for the endless ground.
    expect(JSON.stringify(laid).length).toBeLessThan(40_000);
  });

  it("never places a thing inside a solid piece of scenery (a house's post, a tree's trunk)", () => {
    const small = island();
    // Many big kinds over the ground around the land: posts all over the places things go.
    const things = Array.from({ length: 24 }, (_, i) => ({
      name: `house ${String.fromCharCode(97 + i)}`,
      size: 'large' as const,
      outsideOnly: true,
    }));
    for (const land of [
      { file: small.file, ...expanse(small.ground, small.size) },
      { file: small.file, ...endlessWorld(small.ground, small.size) },
    ]) {
      const many = GameManifestSchema.parse({
        ...game(),
        scenes: [
          {
            ...game().scenes[0]!,
            spawns: [
              ...game().scenes[0]!.spawns,
              { place: 'scatter', entity: 'candy', count: 40 },
              { place: 'scatter', entity: 'bee', count: 10 },
            ],
          },
        ],
      });
      const scene = withGround(many, land, things).scenes[0]!;
      const g = scene.ground!;
      expect((g.endless ?? g.around)!.scatter!.length).toBeGreaterThan(10);
      const hero = scene.spawns.find((s) => s.entity === 'robot')!;
      const start = hero.place === 'at' ? { x: hero.x, y: hero.y } : undefined;
      for (const s of scene.spawns)
        if (s.place === 'at' && s.entity !== 'robot')
          expect(
            insideScenery(g, land.size, start, s.x, s.y, 48),
            `${s.entity} at ${s.x},${s.y}`,
          ).toBe(false);
    }
  });

  it("drops the coder's own ground (a pond, a rock) from a land game: no plain boxes", () => {
    const base = game();
    const withOwn = GameManifestSchema.parse({
      ...base,
      assets: { ...base.assets, pond: { kind: 'terrain' }, rock: { kind: 'terrain' } },
      entities: {
        ...base.entities,
        pond: { asset: 'pond', size: { width: 240, height: 160 }, behaviors: [{ type: 'solid' }] },
        rock: { asset: 'rock', behaviors: [{ type: 'solid' }] },
      },
      scenes: [
        {
          ...base.scenes[0]!,
          spawns: [
            ...base.scenes[0]!.spawns,
            { place: 'at', entity: 'pond', x: 300, y: 600 },
            { place: 'at', entity: 'rock', x: 400, y: 300 },
          ],
        },
      ],
    });
    const small = island();
    // On the land alone: both leave the layout (the land shows its own water and rocks).
    const onLand = withGround(withOwn, small).scenes[0]!.spawns.map((s) => s.entity);
    expect(onLand).not.toContain('pond');
    expect(onLand).not.toContain('rock');
    // In an expansive world the rock (the packs have rocks) scatters over the ground around;
    // the pond never does (water is the land's).
    const wide = withGround(withOwn, {
      file: small.file,
      ...endlessWorld(small.ground, small.size),
    });
    const fields = wide.scenes[0]!.ground!.endless!.scatter!.map((f) => f.slot);
    expect(fields).toContain('rock');
    expect(fields).not.toContain('pond');
  });

  it('leaves other games and tile-map scenes alone', () => {
    const land = island();
    const flat = { ...game(), display: { view: '2d' as const } };
    expect(withGround(flat, land)).toBe(flat);
    expect(withGround(game(), undefined)).toEqual(game());
  });
});
