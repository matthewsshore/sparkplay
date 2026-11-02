import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { loadManifest } from './manifest.js';
import { STEPS_PER_SECOND } from './loop.js';
import { minimalManifest } from './test-manifests.js';
import { DEFAULT_ENTITY_SIZE, World, type ScriptFn } from './world.js';

const examplesDir = join(import.meta.dirname, '..', '..', '..', 'spec', 'examples', 'manifests');

function run(world: World, steps: number): World {
  for (let i = 0; i < steps; i++) world.step();
  return world;
}

describe('World', () => {
  it('loads the first scene and spawns its entities', () => {
    const state = new World(minimalManifest(), { seed: 1 }).getState();
    expect(state).toMatchObject({ sceneIndex: 0, sceneId: 'field', step: 0, time: 0 });
    expect(state.entities.map((e) => e.entity)).toEqual(['hero', ...Array<string>(5).fill('star')]);
    expect(state.entities[0]).toEqual({
      id: 1,
      entity: 'hero',
      x: 360,
      y: 640,
      ...DEFAULT_ENTITY_SIZE,
      vx: 0,
      vy: 0,
    });
    expect(state.entities[1]).toMatchObject({ width: 32, height: 32 });
  });

  it('scatters entities inside the scene (or the given area)', () => {
    const world = new World(minimalManifest(), { seed: 9 });
    for (const star of world.getState().entities.filter((e) => e.entity === 'star')) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThan(720);
      expect(star.y).toBeLessThan(1280);
    }
    world.loadScene(1);
    for (const star of world.getState().entities.filter((e) => e.entity === 'star')) {
      expect(star.x).toBeGreaterThanOrEqual(1000);
      expect(star.x).toBeLessThan(1500);
      expect(star.y).toBeGreaterThanOrEqual(100);
      expect(star.y).toBeLessThan(300);
    }
  });

  it('places the same things for the same seed, and different things for another seed', () => {
    const a = new World(minimalManifest(), { seed: 5 }).getState().entities;
    const b = new World(minimalManifest(), { seed: 5 }).getState().entities;
    const c = new World(minimalManifest(), { seed: 6 }).getState().entities;
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('advances time in fixed steps', () => {
    const world = run(new World(minimalManifest(), { seed: 1 }), STEPS_PER_SECOND * 2);
    expect(world.getState()).toMatchObject({ step: 120, time: 2, sceneTime: 2 });
  });

  it('moves entities by their velocity each step', () => {
    const world = new World(minimalManifest(), { seed: 1 });
    const hero = world.spawn('hero', 0, 0);
    hero.vx = 60;
    hero.vy = -30;
    run(world, STEPS_PER_SECOND);
    const moved = world.getState().entities.find((e) => e.id === hero.id)!;
    expect(moved.x).toBeCloseTo(60);
    expect(moved.y).toBeCloseTo(-30);
  });

  it('switches scenes: clears entities, resets scene time, keeps ids unique', () => {
    const world = run(new World(minimalManifest(), { seed: 1 }), 30);
    const oldIds = world.getState().entities.map((e) => e.id);
    world.loadScene(1);
    const state = world.getState();
    expect(state).toMatchObject({ sceneIndex: 1, sceneId: 'meadow', step: 30, sceneTime: 0 });
    expect(state.entities).toHaveLength(5);
    expect(state.entities.some((e) => oldIds.includes(e.id))).toBe(false);
    expect(world.sceneSize).toEqual({ width: 2000, height: 1280 });
    expect(() => world.loadScene(2)).toThrow(/Scene index must be 0 to 1, got 2/);
  });

  it('spawns and despawns', () => {
    const world = new World(minimalManifest(), { seed: 1 });
    const star = world.spawn('star', 10, 20);
    expect(world.liveEntities).toContain(star);
    expect(world.despawn(star.id)).toBe(true);
    expect(world.despawn(star.id)).toBe(false);
    expect(() => world.spawn('moon', 0, 0)).toThrow(/Unknown entity "moon"/);
  });

  it('returns a copy from getState()', () => {
    const world = new World(minimalManifest(), { seed: 1 });
    world.getState().entities[0]!.x = 9999;
    expect(world.getState().entities[0]!.x).toBe(360);
  });
});

describe('script hooks', () => {
  function withHooks(hooks: ReturnType<typeof minimalManifest>['hooks']) {
    const manifest = minimalManifest();
    manifest.hooks = hooks;
    return manifest;
  }

  it('requires every hooked script to be provided', () => {
    const manifest = withHooks([
      { on: 'start', script: 'hello' },
      { on: 'update', script: 'tick' },
    ]);
    expect(() => new World(manifest, { seed: 1, scripts: { hello: () => {} } })).toThrow(
      /script functions that weren't provided: "tick"\. Pass them to createGame, e\.g\. createGame\(\{ \.\.\., scripts: \{ tick \} \}\)/,
    );
  });

  it('does not accept inherited object properties as scripts', () => {
    const manifest = withHooks([{ on: 'start', script: 'toString' }]);
    expect(() => new World(manifest, { seed: 1, scripts: {} })).toThrow(/"toString"/);
  });

  it('runs start hooks on scene start, filtered by scene', () => {
    const seen: string[] = [];
    const all = vi.fn<ScriptFn>((ctx) => seen.push(`${ctx.sceneId}@${ctx.time}`));
    const meadowOnly = vi.fn<ScriptFn>();
    const manifest = withHooks([
      { on: 'start', script: 'all' },
      { on: 'start', script: 'meadowOnly', scene: 'meadow' },
    ]);
    const world = new World(manifest, { seed: 1, scripts: { all, meadowOnly } });
    expect(seen).toEqual(['field@0']);
    expect(meadowOnly).not.toHaveBeenCalled();
    world.loadScene(1);
    expect(all).toHaveBeenCalledTimes(2);
    expect(meadowOnly).toHaveBeenCalledOnce();
  });

  it('runs update hooks every step and every-hooks on their interval', () => {
    const tick = vi.fn<ScriptFn>();
    const times: number[] = [];
    const halfSecond = vi.fn<ScriptFn>((ctx) => times.push(ctx.sceneTime));
    const manifest = withHooks([
      { on: 'update', script: 'tick' },
      { on: 'every', seconds: 0.5, script: 'halfSecond' },
    ]);
    run(new World(manifest, { seed: 1, scripts: { tick, halfSecond } }), STEPS_PER_SECOND * 2);
    expect(tick).toHaveBeenCalledTimes(120);
    expect(halfSecond).toHaveBeenCalledTimes(4);
    expect(times[0]).toBeCloseTo(0.5);
  });
});

describe('example manifests', () => {
  const files = readdirSync(examplesDir).filter((f) => f.endsWith('.json'));

  it.each(files)('%s loads and runs', (file) => {
    const manifest = loadManifest(JSON.parse(readFileSync(join(examplesDir, file), 'utf8')));
    const scripts = Object.fromEntries(manifest.hooks.map((h) => [h.script, () => {}]));
    const world = run(new World(manifest, { seed: 123, scripts }), 60);
    expect(world.getState().entities.some((e) => e.entity === manifest.player)).toBe(true);
    for (let i = 1; i < manifest.scenes.length; i++) world.loadScene(i);
  });
});
