import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadManifest } from './manifest.js';
import { minimalManifest } from './test-manifests.js';
import { GROUND_BAND, World, type ScriptFn } from './world.js';

const examples = join(import.meta.dirname, '..', '..', '..', 'spec', 'examples', 'manifests');
const jelly = () =>
  loadManifest(JSON.parse(readFileSync(join(examples, 'jelly-jump.json'), 'utf8')));

describe('camera', () => {
  it('stays at (0, 0) when the scene fits the screen', () => {
    const w = new World(minimalManifest(), { seed: 1 });
    w.step();
    expect(w.getState().camera).toEqual({ x: 0, y: 0 });
  });

  it('starts centered on the followed entity, clamped to the scene', () => {
    // Jelly Jump level 1 is 720 x 1800; the jelly starts near the bottom. It's a platformer,
    // so the camera may look GROUND_BAND below the scene to keep the ground above the buttons.
    const w = new World(jelly(), { seed: 1 });
    expect(w.getState().camera).toEqual({ x: 0, y: 1800 - 1280 + GROUND_BAND });
  });

  it('lifts side-on games above the on-screen buttons, and only those', () => {
    const platformer = minimalManifest();
    platformer.entities.hero!.behaviors = [{ type: 'platformer' }];
    const w = new World(platformer, { seed: 1 });
    expect(w.groundBand).toBe(GROUND_BAND);
    expect(w.getState().camera).toEqual({ x: 0, y: GROUND_BAND }); // No camera: lifted anyway.
    expect(new World(minimalManifest(), { seed: 1 }).groundBand).toBe(0); // Top-down.
  });

  it('eases after the target and never shows outside the scene', () => {
    const w = new World(minimalManifest(), { seed: 1 });
    w.loadScene(1); // 2000 wide, follows the hero at x = 100.
    expect(w.camera).toEqual({ x: 0, y: 0 });
    w.teleportPlayer(1500, 640);
    w.step();
    const first = w.camera.x;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(1500 - 360);
    for (let i = 0; i < 120; i++) w.step();
    expect(w.camera).toEqual({ x: 1500 - 360, y: 0 });
    w.teleportPlayer(1990, 640);
    for (let i = 0; i < 120; i++) w.step();
    expect(w.camera.x).toBe(2000 - 720);
  });

  it('turns screen touches into world positions', () => {
    const manifest = minimalManifest();
    manifest.hooks = [{ on: 'update', script: 'read' }];
    const seen: string[] = [];
    const read: ScriptFn = (ctx) => {
      const p = ctx.input.pointer;
      if (p) seen.push(`${p.x},${p.y}`);
    };
    const w = new World(manifest, { seed: 1, scripts: { read } });
    w.loadScene(1);
    w.teleportPlayer(1500, 640);
    for (let i = 0; i < 120; i++) w.step();
    w.setInput(['primary'], { x: 10, y: 20 });
    w.step();
    // Hooks run after the camera moved this step, so they see screen + current camera.
    expect(w.camera.x).toBeGreaterThan(1000);
    expect(seen.at(-1)).toBe(`${w.camera.x + 10},${w.camera.y + 20}`);
    // The state and the input log keep the screen position (what the device reported).
    expect(w.getState().pointer).toEqual({ x: 10, y: 20 });
  });
});
