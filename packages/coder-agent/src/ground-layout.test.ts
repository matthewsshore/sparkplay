import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { groundHeight, insideScenery, landHeight } from '@sparkplay/sdk/headless';
import { ENDLESS_SIZE, GameManifestSchema, type GameManifest, type Ground } from '@sparkplay/spec';
import {
  CLUSTER_EDGE,
  EXPANSE,
  expanse,
  endlessWorld,
  LAND_COPIES,
  LAND_SLOT,
  prepareLand,
  SCENERY_SIZES,
  startOnLand,
  SCENERY_TRIANGLES,
  walkableArea,
  withGround,
  type PreparedLand,
} from './ground-layout.js';
import { writeFixtureLand } from './land-fixture.js';
import { writeGame } from './writer.js';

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

  it('starts the hero in front of the middle, moves everything onto the land, drops decorations', () => {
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
    // In front of the island's middle (the bottom half), with room all round: not at its edge.
    expect(Math.abs(robot!.x - 800)).toBeLessThan(300);
    expect(robot!.y).toBeGreaterThan(700);
    expect(robot!.y).toBeLessThan(1000);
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

describe('a game laid out around water and paths (D3)', () => {
  const fixture = writeFixtureLand(mkdtempSync(join(tmpdir(), 'land-')));
  /** The game, plus a pond the coder drew as a danger and a sandy path. */
  function wetGame(): GameManifest {
    const manifest = game();
    manifest.assets.pond = { kind: 'terrain' };
    manifest.assets['sand-path'] = { kind: 'terrain' };
    manifest.entities.pond = {
      asset: 'pond',
      behaviors: [{ type: 'hazard', effect: 'lose-life' }],
    };
    manifest.entities['sand-path'] = { asset: 'sand-path', behaviors: [] };
    manifest.scenes[0]!.spawns.push(
      { place: 'at', entity: 'pond', x: 500, y: 600 },
      { place: 'at', entity: 'sand-path', x: 300, y: 900 },
    );
    return GameManifestSchema.parse(manifest);
  }
  const scenery = [
    { name: 'mushroom', size: 'small' as const },
    { name: 'flower bush', size: 'small' as const },
    { name: 'candy tree', size: 'medium' as const },
    { name: 'gumdrop', size: 'medium' as const },
  ];

  it('reads the pond and the path from the land model', async () => {
    const land = await prepareLand(await fixture, { world: 'land' });
    const kinds = land.surface!.kinds;
    expect(kinds).toHaveLength(land.ground.heights.data.length);
    expect(kinds.filter((k) => k === 'water').length).toBeGreaterThan(100);
    expect(kinds.filter((k) => k === 'path').length).toBeGreaterThan(100);
    // Most of the land is still ground.
    expect(kinds.filter((k) => k === 'ground').length).toBeGreaterThan(kinds.length / 3);
  });

  for (const world of ['land', 'endless'] as const)
    it(`keeps scenery off water and paths, pieces out of the water (${world})`, async () => {
      const land = await prepareLand(await fixture, { world });
      const laid = withGround(wetGame(), land, scenery);
      expect(GameManifestSchema.safeParse(laid).success).toBe(true);
      const { columns, rows } = land.ground.heights;
      const area = land.ground.area ?? { x: 0, y: 0, ...land.size };
      const step = area.width / (columns - 1);
      const kindAt = (x: number, y: number) => {
        const c = Math.round((x - area.x) / step);
        const r = Math.round(((y - area.y) * (rows - 1)) / area.height);
        if (c < 0 || r < 0 || c >= columns || r >= rows) return 'outside';
        return land.surface!.kinds[r * columns + c]!;
      };
      const wetOrPath: { x: number; y: number }[] = [];
      land.surface!.kinds.forEach((k, i) => {
        if (k === 'water' || k === 'path')
          wetOrPath.push({
            x: area.x + (i % columns) * step,
            y: area.y + (Math.floor(i / columns) * area.height) / (rows - 1),
          });
      });
      const spawns = laid.scenes[0]!.spawns.filter(
        (s): s is Extract<typeof s, { place: 'at' }> => s.place === 'at',
      );
      // The pond and path the coder drew are gone: the land shows its own.
      expect(spawns.some((s) => s.entity === 'pond' || s.entity === 'sand-path')).toBe(false);
      // Scenery: some placed, none on water or a path or right beside them.
      const ids = ['mushroom', 'flower-bush', 'candy-tree', 'gumdrop'];
      const placed = spawns.filter((s) => ids.includes(s.entity));
      expect(placed.length).toBeGreaterThan(4);
      for (const s of placed) {
        const pixels = laid.entities[s.entity]!.size!.width;
        const nearest = Math.min(...wetOrPath.map((p) => Math.hypot(p.x - s.x, p.y - s.y)));
        expect(nearest).toBeGreaterThanOrEqual(pixels / 2 + step - 1);
      }
      // The game's pieces and the hero: never in the water.
      for (const s of spawns.filter((s) => ['robot', 'candy', 'bee', 'unicorn'].includes(s.entity)))
        expect(kindAt(s.x, s.y)).not.toBe('water');
    });

  for (const world of ['endless', 'expanse'] as const)
    it(`keeps some of the world's things on the land, in clusters near its edges (${world})`, async () => {
      const land = await prepareLand(await fixture, { world });
      const laid = withGround(wetGame(), land, scenery);
      const area = land.ground.area!;
      const spawns = laid.scenes[0]!.spawns.filter(
        (s): s is Extract<typeof s, { place: 'at' }> => s.place === 'at',
      );
      const ids = ['mushroom', 'flower-bush', 'candy-tree', 'gumdrop'];
      const things = spawns.filter((s) => ids.includes(s.entity));
      const inside = (s: { x: number; y: number }) =>
        landHeight(land.ground, land.size, s.x, s.y) !== null;
      const onLand = things.filter(inside);
      // A few of each kind, and more out on the hills around it.
      for (const id of ids)
        expect(onLand.filter((s) => s.entity === id).length).toBeGreaterThanOrEqual(LAND_COPIES);
      expect(things.length).toBeGreaterThan(onLand.length);
      for (const s of onLand) {
        // Near the land's edge: some way out within reach has no land.
        const near = Array.from({ length: 32 }, (_, i) => (i * Math.PI) / 16).some(
          (a) =>
            !inside({
              x: s.x + Math.cos(a) * (CLUSTER_EDGE + 50),
              y: s.y + Math.sin(a) * (CLUSTER_EDGE + 50),
            }),
        );
        expect(near).toBe(true);
        // In a cluster: another thing close by, but not inside it.
        const next = Math.min(
          ...things.filter((o) => o !== s).map((o) => Math.hypot(o.x - s.x, o.y - s.y)),
        );
        expect(next).toBeGreaterThanOrEqual(72 - 1);
        expect(next).toBeLessThan(300);
      }
      // One cluster is in sight ahead of the hero's start.
      const hero = spawns.find((s) => s.entity === 'robot')!;
      const ahead = onLand.map((s) => Math.hypot(s.x - hero.x, s.y - hero.y));
      expect(Math.min(...ahead)).toBeLessThan(1200);
      // The clusters are spread out, not all in one corner.
      const xs = onLand.map((s) => s.x);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(area.width / 4);
    });

  it('starts the hero on the biggest open dry land, not the high terrace or by the water', async () => {
    const land = await prepareLand(await fixture, { world: 'land' });
    const walk = walkableArea(land.ground, land.size, land.surface);
    const start = startOnLand(walk)!;
    // On the main land (the terrace is 0.9 units up: 360 px at this scale; the grass about 40).
    expect(groundHeight(land.ground, land.size, start.x, start.y)!).toBeLessThan(100);
    // In the front half, with room all round (at least half as open as the widest point).
    expect(start.y).toBeGreaterThan(land.size.height / 2);
    const i = walk.points.indexOf(start);
    expect(walk.open[i]!).toBeGreaterThanOrEqual(Math.max(...walk.open) / 2);
    // The water isn't walkable land, so nothing of the walkable area is in the pond.
    const robot = withGround(wetGame(), land).scenes[0]!.spawns.find((s) => s.entity === 'robot');
    expect(robot).toMatchObject({ x: Math.round(start.x), y: Math.round(start.y) });
  });

  it('starts on the biggest area even when a smaller one is in front', () => {
    // Two flat areas joined by nothing: a small one at the front, a big one behind.
    const size = { width: 1600, height: 1200 };
    const columns = 33;
    const rows = 25;
    const data: number[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < columns; c++)
        data.push(
          r >= 2 && r <= 15 && c >= 3 && c <= 29
            ? 100
            : r >= 19 && r <= 22 && c >= 14 && c <= 18
              ? 400
              : -1,
        );
    const ground: Ground = { slot: LAND_SLOT, heights: { columns, rows, data } };
    const start = startOnLand(walkableArea(ground, size))!;
    expect(groundHeight(ground, size, start.x, start.y)).toBe(100);
  });

  it('writes the game with no placeholder shapes: every piece has a model', async () => {
    const file = await fixture;
    const land = await prepareLand(file, { world: 'endless' });
    const manifest = wetGame();
    // A danger and a thing to collect no model is named for.
    manifest.assets.snarl = { kind: 'enemy' };
    manifest.entities.snarl = { asset: 'snarl', behaviors: [{ type: 'chase', speed: 60 }] };
    manifest.assets.candy = { kind: 'collectible' };
    manifest.scenes[0]!.spawns.push({ place: 'at', entity: 'snarl', x: 200, y: 200 });
    const laid = withGround(manifest, land, scenery);
    const root = mkdtempSync(join(tmpdir(), 'land-game-'));
    const { dir } = writeGame(laid, undefined, { id: 'land-game', root, land: file });
    const written = GameManifestSchema.parse(
      JSON.parse(readFileSync(join(dir, 'src/manifest.json'), 'utf8')),
    );
    const pack = JSON.parse(readFileSync(join(dir, 'src/asset-pack.json'), 'utf8')) as Record<
      string,
      string
    >;
    const scene = written.scenes[0]!;
    const slots = new Set(scene.spawns.flatMap((s) => written.entities[s.entity]?.asset ?? []));
    for (const f of scene.ground?.endless?.scatter ?? []) slots.add(f.slot);
    // Spawned by the game as it runs (the thing to collect keeps appearing ahead).
    for (const e of Object.values(written.entities))
      for (const b of e.behaviors)
        if (b.type === 'spawner') slots.add(written.entities[b.entity]!.asset!);
    expect(slots.size).toBeGreaterThan(3);
    for (const slot of slots) expect(pack[slot], slot).toMatch(/\.glb$/);
    // A world's thing with no model (nothing was made here): left out, not drawn as a box.
    expect(scene.spawns.some((s) => s.entity === 'gumdrop')).toBe(false);
    expect(laid.scenes[0]!.spawns.some((s) => s.entity === 'gumdrop')).toBe(true);
  });
});
