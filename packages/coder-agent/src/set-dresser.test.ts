import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GameDesignSchema,
  GameManifestSchema,
  type GameDesign,
  type GameManifest,
} from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { loadLibrary } from './models.js';
import { placeKit, tuneFromNotes, withSetDressing, withSideScenery } from './set-dresser.js';

const library = loadLibrary();
/** A top-down reference game, drawn in 3D (seen from behind the hero). */
const walkAround = (): GameManifest => {
  const manifest = GameManifestSchema.parse(
    JSON.parse(
      readFileSync(join(repoRoot, 'games/reference/bunny-garden-dash/src/manifest.json'), 'utf8'),
    ),
  );
  return { ...manifest, display: { ...manifest.display, view: '3d' } };
};
/** The example design with a desert's scenery (one the library can't draw). */
const desert = (): GameDesign => {
  const design = GameDesignSchema.parse(
    JSON.parse(
      readFileSync(join(repoRoot, 'packages/spec/examples/designs/star-dragon.json'), 'utf8'),
    ),
  );
  return {
    ...design,
    things: [
      ...design.things.filter((t) => t.role !== 'scenery'),
      { id: 'palm-tree', role: 'scenery', description: 'a palm', behavior: 'still', size: 'large' },
      { id: 'rock', role: 'scenery', description: 'a rock', behavior: 'still', size: 'medium' },
      { id: 'cactus', role: 'scenery', description: 'a cactus', behavior: 'still', size: 'medium' },
      { id: 'seaweed', role: 'scenery', description: 'seaweed', behavior: 'still', size: 'small' },
    ],
  };
};
const added = (before: GameManifest, after: GameManifest, scene = 0) =>
  after.scenes[scene]!.spawns.slice(before.scenes[scene]!.spawns.length);

describe('the place kit', () => {
  it("adds the design's scenery the library can draw, and leaves out what it can't", () => {
    const { manifest, kit } = placeKit(walkAround(), desert(), library);
    expect(kit.map((k) => k.entity).sort()).toEqual(['cactus', 'palm-tree', 'rock']);
    expect(kit.find((k) => k.entity === 'palm-tree')?.size).toBe('large');
    // Seaweed would only be a colored shape.
    expect(manifest.entities.seaweed).toBeUndefined();
    expect(manifest.assets.cactus).toMatchObject({ kind: 'terrain' });
  });
});

describe('the set dresser', () => {
  it('dresses a walk-around world along its side and far edges, clear of the start and pieces', () => {
    const before = walkAround();
    const after = withSetDressing(before, desert(), library);
    expect(() => GameManifestSchema.parse(after)).not.toThrow();
    const scene = before.scenes[0]!;
    const width = scene.size?.width ?? before.display?.width ?? 720;
    const height = scene.size?.height ?? before.display?.height ?? 1280;
    const spots = added(before, after);
    expect(spots.length).toBeGreaterThanOrEqual(8);
    // Nothing the coder placed moved.
    expect(after.scenes[0]!.spawns.slice(0, scene.spawns.length)).toEqual(scene.spawns);
    const start = scene.spawns.find((s) => s.entity === before.player && s.place === 'at');
    const placed = scene.spawns.filter(
      (s): s is Extract<typeof s, { place: 'at' }> =>
        s.place === 'at' && s.entity !== before.player,
    );
    const band = Math.min(width, height) * 0.2;
    for (const s of spots) {
      if (s.place !== 'at') throw new Error('dressing is placed exactly');
      expect(['cactus', 'palm-tree', 'rock']).toContain(s.entity);
      // Along the sides or the far edge: never the near edge, where the camera is.
      expect(s.x < band || s.x > width - band || s.y < band).toBe(true);
      if (start?.place === 'at') {
        expect(Math.hypot(s.x - start.x, s.y - start.y)).toBeGreaterThanOrEqual(160);
        // Seen from behind: only ahead of the start, never up close to the camera.
        expect(s.y).toBeLessThan(start.y - 140);
      }
      for (const p of placed) expect(Math.hypot(s.x - p.x, s.y - p.y)).toBeGreaterThanOrEqual(80);
    }
    // Every kind is used, landmarks (large) are a few.
    expect(new Set(spots.map((s) => s.entity)).size).toBe(3);
    expect(spots.filter((s) => s.entity === 'palm-tree').length).toBeLessThanOrEqual(
      Math.max(1, Math.floor(spots.length * 0.25)),
    );
  });

  it('dresses the same game the same way every time', () => {
    expect(withSetDressing(walkAround(), desert(), library)).toEqual(
      withSetDressing(walkAround(), desert(), library),
    );
  });

  it('only tops a scene up: one already dressed is left alone', () => {
    const once = withSetDressing(walkAround(), desert(), library);
    expect(withSetDressing(once, desert(), library)).toEqual(once);
  });

  it('leaves alone 2D games, side-view games, themed rooms, made lands and places it has nothing for', () => {
    const flat = { ...walkAround(), display: { view: '2d' as const } };
    expect(withSetDressing(flat, desert(), library)).toEqual(flat);
    const room = walkAround();
    room.display = { ...room.display, theme: 'space-station' };
    expect(withSetDressing(room, desert(), library)).toEqual(room);
    const land = walkAround();
    land.scenes = land.scenes.map((s) => ({
      ...s,
      ground: { slot: 'world-land', heights: { columns: 2, rows: 2, data: [0, 0, 0, 0] } },
    }));
    expect(withSetDressing(land, desert(), library)).toEqual(land);
    const nothing = { ...desert(), things: desert().things.filter((t) => t.id === 'seaweed') };
    const plain = walkAround();
    expect(withSetDressing(plain, nothing, library)).toEqual(plain);
  });
});

describe("a side-view game's backdrop", () => {
  /** A 3D side-view reference game (jumping across a meadow). */
  const sideView = (): GameManifest =>
    GameManifestSchema.parse(
      JSON.parse(
        readFileSync(join(repoRoot, 'games/reference/meadow-3d/src/manifest.json'), 'utf8'),
      ),
    );
  it("is made of the place's own things the packs have, and nothing goes in the level", () => {
    const before = sideView();
    const after = withSideScenery(before, desert(), library);
    expect(() => GameManifestSchema.parse(after)).not.toThrow();
    const scenery = after.display?.scenery ?? [];
    expect(scenery.length).toBeGreaterThanOrEqual(3);
    expect(scenery.find((s) => s.model === 'kenney-nature/tree-palm')?.size).toBe('large');
    expect(scenery.some((s) => s.model.includes('cactus'))).toBe(true);
    expect(after.scenes).toEqual(before.scenes);
    expect(after.entities).toEqual(before.entities);
    // Once set, it stays; walk-around games are the set dresser's.
    expect(withSideScenery(after, desert(), library)).toBe(after);
    const around = walkAround();
    expect(withSideScenery(around, desert(), library)).toBe(around);
  });
});

describe("the dresser's answer to the looks judge", () => {
  it('adds more when bare, fewer when crowded, and the scenery the notes name', () => {
    const world = walkAround();
    expect(tuneFromNotes(world, ['Bare world: add rocks, logs and a unicorn.'], library)).toEqual({
      density: 1.6,
      extra: ['rock', 'log'],
    });
    // Only things asked for: not the floor, a colour, a word from a model's name that isn't
    // the thing, or what a note says to replace or why.
    expect(
      tuneFromNotes(
        world,
        [
          'Make the red ground look like grass, not plain block tiles.',
          'Add a straight row of fences so a third of the screen is not blank.',
          'Scatter mushrooms instead of plain green blobs.',
        ],
        library,
      )?.extra,
    ).toEqual(['fence', 'mushroom']);
    expect(tuneFromNotes(world, ['Too cluttered: trees hide the hero.'], library)?.density).toBe(
      0.6,
    );
    // Fewer means fewer than the usual dressing, from the coder's own world.
    const usual = withSetDressing(world, desert(), library);
    const fewer = withSetDressing(world, desert(), library, { density: 0.6, extra: [] });
    const more = withSetDressing(world, desert(), library, { density: 1.6, extra: ['log'] });
    expect(added(world, fewer).length).toBeLessThan(added(world, usual).length);
    expect(added(world, more).length).toBeGreaterThan(added(world, usual).length);
    expect(added(world, more).some((s) => s.entity === 'log')).toBe(true);
  });
  it('leaves games it cannot dress to the coder', () => {
    const flat = { ...walkAround(), display: { view: '2d' as const } };
    expect(tuneFromNotes(flat, ['Bare.'], library)).toBeUndefined();
  });
});
