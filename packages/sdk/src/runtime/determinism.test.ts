/**
 * The determinism contract: the same manifest, scripts, seed and inputs always produce the
 * same state, whatever the frame rate. This is what makes every QA failure replayable.
 */
import { describe, expect, it } from 'vitest';
import type { GameManifest } from '@sparkplay/spec';
import { FixedStepLoop } from './loop.js';
import { minimalManifest } from './test-manifests.js';
import { replay, World, type InputLogEntry, type ScriptFn, type WorldOptions } from './world.js';

/**
 * A small game whose state depends on the seed (random spawns, random speeds), on timers and
 * on input: "left"/"right" steer every star, "fire" spawns a star at a random place.
 */
function testGame(seed: number): { manifest: GameManifest; options: WorldOptions } {
  const manifest = minimalManifest();
  manifest.hooks = [
    { on: 'start', script: 'setup' },
    { on: 'update', script: 'steer' },
  ];
  const stars = new Set<number>();
  const setup: ScriptFn = (ctx) => {
    ctx.timers.every(0.5, (c) => {
      stars.add(c.spawn('star', c.rng.range(0, 720), c.rng.range(0, 1280)));
    });
    ctx.timers.after(3, (c) => {
      const [first] = stars;
      if (first !== undefined && c.despawn(first)) stars.delete(first);
    });
  };
  const steer: ScriptFn = (ctx) => {
    if (ctx.input.wasPressed('fire')) stars.add(ctx.spawn('star', ctx.rng.range(0, 720), 100));
    const dir = (ctx.input.isDown('right') ? 1 : 0) - (ctx.input.isDown('left') ? 1 : 0);
    for (const id of stars) ctx.setVelocity(id, dir * ctx.rng.range(50, 150), 20);
  };
  return { manifest, options: { seed, scripts: { setup, steer } } };
}

/** Input script: which actions are held from which step. */
const INPUTS: InputLogEntry[] = [
  { step: 10, actions: ['right'] },
  { step: 45, actions: ['fire', 'right'] },
  { step: 46, actions: ['right'] },
  { step: 90, actions: [] },
  { step: 120, actions: ['left'] },
  { step: 200, actions: ['fire'] },
  { step: 230, actions: [] },
];
const STEPS = 300;

/** Plays the input script by calling world.step() directly. */
function playStepByStep(seed: number): World {
  const { manifest, options } = testGame(seed);
  return replay(manifest, options, INPUTS, STEPS);
}

/** Plays the input script through the fixed-step loop at a given frame rate. */
function playAtFrameRate(seed: number, fps: number): World {
  const { manifest, options } = testGame(seed);
  const world = new World(manifest, options);
  const byStep = new Map(INPUTS.map((e) => [e.step, e.actions]));
  const loop = new FixedStepLoop(() => {
    const step = world.getState().step;
    if (step >= STEPS) return; // The last frame may cover more steps than we want.
    // Inputs are stamped with the step they apply to, as the input layer will do.
    const actions = byStep.get(step + 1);
    if (actions) world.setInput(actions);
    world.step();
  });
  while (world.getState().step < STEPS) loop.advance(1000 / fps);
  return world;
}

describe('determinism', () => {
  it('gives an identical state for the same seed and inputs', () => {
    const a = playStepByStep(1234).getState();
    const b = playStepByStep(1234).getState();
    expect(a.step).toBe(STEPS);
    expect(a.entities.length).toBeGreaterThan(5);
    expect(a).toEqual(b);
  });

  it('gives a different state for a different seed', () => {
    expect(playStepByStep(1234).getState()).not.toEqual(playStepByStep(4321).getState());
  });

  it('gives a different state for different inputs', () => {
    const { manifest, options } = testGame(1234);
    const changed = INPUTS.map((e) => (e.step === 120 ? { ...e, actions: ['right'] } : e));
    expect(replay(manifest, options, changed, STEPS).getState()).not.toEqual(
      playStepByStep(1234).getState(),
    );
  });

  it('gives an identical state at any frame rate', () => {
    const expected = playStepByStep(77).getState();
    for (const fps of [30, 60, 144]) {
      expect(playAtFrameRate(77, fps).getState()).toEqual(expected);
    }
  });

  it('replays a recorded run from its seed and input log', () => {
    const original = playStepByStep(99);
    const log = original.inputLog;
    expect(log).toEqual(INPUTS);
    const { manifest, options } = testGame(99);
    expect(replay(manifest, options, log, STEPS).getState()).toEqual(original.getState());
  });
});

describe('input', () => {
  it('applies input from the next step and records only changes', () => {
    const world = new World(minimalManifest(), { seed: 1 });
    world.setInput(['jump', 'left', 'left']);
    expect(world.getState().actions).toEqual([]);
    world.step();
    expect(world.getState().actions).toEqual(['jump', 'left']);
    world.setInput(['left', 'jump']);
    world.step();
    world.step();
    expect(world.inputLog).toEqual([{ step: 1, actions: ['jump', 'left'] }]);
  });

  it('reports wasPressed only on the first step', () => {
    const manifest = minimalManifest();
    manifest.hooks = [{ on: 'update', script: 'read' }];
    const seen: string[] = [];
    const read: ScriptFn = (ctx) =>
      seen.push(
        `${ctx.input.isDown('jump') ? 'D' : '-'}${ctx.input.wasPressed('jump') ? 'P' : '-'}`,
      );
    const world = new World(manifest, { seed: 1, scripts: { read } });
    world.setInput(['jump']);
    world.step();
    world.step();
    world.setInput([]);
    world.step();
    expect(seen).toEqual(['DP', 'D-', '--']);
  });

  it('applies and records the pointer, and replays it', () => {
    const manifest = minimalManifest();
    manifest.hooks = [{ on: 'update', script: 'follow' }];
    const seen: string[] = [];
    const scripts = {
      follow: (ctx: Parameters<ScriptFn>[0]) => {
        const p = ctx.input.pointer;
        seen.push(p ? `${p.x},${p.y}` : '-');
      },
    };
    const world = new World(manifest, { seed: 1, scripts });
    world.setInput(['primary'], { x: 10, y: 20 });
    world.step();
    world.setInput(['primary'], { x: 10, y: 20 });
    world.step();
    world.setInput(['primary'], { x: 30, y: 20 });
    world.step();
    world.setInput([]);
    world.step();
    expect(seen).toEqual(['10,20', '10,20', '30,20', '-']);
    expect(world.getState().pointer).toBeNull();
    expect(world.inputLog).toEqual([
      { step: 1, actions: ['primary'], pointer: { x: 10, y: 20 } },
      { step: 3, actions: ['primary'], pointer: { x: 30, y: 20 } },
      { step: 4, actions: [] },
    ]);
    seen.length = 0;
    replay(manifest, { seed: 1, scripts }, world.inputLog, 4);
    expect(seen).toEqual(['10,20', '10,20', '30,20', '-']);
  });

  it('rejects a bad pointer', () => {
    const world = new World(minimalManifest(), { seed: 1 });
    expect(() => world.setInput([], { x: Number.NaN, y: 0 })).toThrow(/Input pointer must have/);
  });

  it('rejects bad action names', () => {
    const world = new World(minimalManifest(), { seed: 1 });
    expect(() => world.setInput([''])).toThrow(/Input actions must be names/);
  });
});

describe('script context', () => {
  it('clears timers when the scene changes', () => {
    const manifest = minimalManifest();
    manifest.hooks = [{ on: 'start', script: 'arm', scene: 'field' }];
    let fired = 0;
    const world = new World(manifest, {
      seed: 1,
      scripts: { arm: (ctx) => void ctx.timers.after(1, () => fired++) },
    });
    world.loadScene(1);
    for (let i = 0; i < 120; i++) world.step();
    expect(fired).toBe(0);
  });

  it('validates numbers passed to spawn and setVelocity', () => {
    const manifest = minimalManifest();
    manifest.hooks = [{ on: 'start', script: 'bad' }];
    expect(
      () =>
        new World(manifest, {
          seed: 1,
          scripts: { bad: (ctx) => void ctx.spawn('star', Number.NaN, 0) },
        }),
    ).toThrow(/spawn: x and y must be numbers/);
    expect(
      () =>
        new World(manifest, {
          seed: 1,
          scripts: { bad: (ctx) => void ctx.setVelocity(1, Infinity, 0) },
        }),
    ).toThrow(/setVelocity: vx and vy must be numbers/);
  });
});
