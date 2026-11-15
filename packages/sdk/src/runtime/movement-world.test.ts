/** Movement blocks running inside the world, on the example games. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { GameManifest } from '@sparkplay/spec';
import { loadManifest } from './manifest.js';
import { World, type Point } from './world.js';

const examples = join(import.meta.dirname, '..', '..', '..', 'spec', 'examples', 'manifests');
const example = (name: string) =>
  loadManifest(JSON.parse(readFileSync(join(examples, `${name}.json`), 'utf8')));
const noop = () => {};

function world(manifest: GameManifest) {
  const scripts = Object.fromEntries(manifest.hooks.map((h) => [h.script, noop]));
  return new World(manifest, { seed: 3, scripts });
}

function play(w: World, steps: number, actions: string[] = [], pointer: Point | null = null) {
  for (let i = 0; i < steps; i++) {
    w.setInput(actions, pointer);
    w.step();
  }
  return w.getState();
}

const playerOf = (w: World) => w.getState().entities.find((e) => e.entity === w.manifest.player)!;

describe('flying (Dragon Star Dash)', () => {
  it('falls to the bottom edge without input and rests there', () => {
    const w = world(example('dragon-star-dash'));
    w.setCheat('invincible', true);
    const state = play(w, 240);
    const dragon = playerOf(w);
    expect(dragon.y).toBe(1280 - dragon.height / 2);
    expect(state.grounded).toBe(true);
  });

  it('flaps up with taps and steers with keys', () => {
    const w = world(example('dragon-star-dash'));
    w.setCheat('invincible', true);
    const startY = playerOf(w).y;
    for (let i = 0; i < 3; i++) {
      play(w, 1, ['primary']);
      play(w, 10);
    }
    expect(playerOf(w).y).toBeLessThan(startY);
    const startX = playerOf(w).x;
    play(w, 30, ['right']);
    expect(playerOf(w).x).toBeCloseTo(startX + 260 * 0.5, 0);
  });

  it('flies toward where you tap', () => {
    const w = world(example('dragon-star-dash'));
    w.setCheat('invincible', true);
    const startX = playerOf(w).x;
    play(w, 1, ['primary'], { x: 700, y: 300 });
    play(w, 20);
    expect(playerOf(w).x).toBeGreaterThan(startX + 40);
  });
});

describe('platformer (Jelly Jump)', () => {
  it('stands on the floor, walks, and jumps onto a one-way platform', () => {
    const w = world(example('jelly-jump'));
    play(w, 60);
    let jelly = playerOf(w);
    // Floor top is at 1800 - 20 - 20 = 1760.
    expect(jelly.y + jelly.height / 2).toBeCloseTo(1760);
    expect(w.getState().grounded).toBe(true);

    // The first platform is at (200, 1500): walk under it, then jump up through it.
    play(w, 40, ['left']);
    jelly = playerOf(w);
    expect(jelly.x).toBeLessThan(250);
    play(w, 1, ['up']);
    play(w, 90); // Up (about 40 steps), then down onto the platform.
    jelly = playerOf(w);
    expect(jelly.y + jelly.height / 2).toBeCloseTo(1500 - 16);
    expect(w.getState().grounded).toBe(true);
  });

  it('is deterministic for the same input', () => {
    const run = () => {
      const w = world(example('jelly-jump'));
      play(w, 30, ['left']);
      play(w, 1, ['left', 'up']);
      play(w, 60, ['right']);
      return w.getState();
    };
    expect(run()).toEqual(run());
  });
});

describe('top-down (Cat vs. Broccoli)', () => {
  it('drags the cat toward a held finger and walks with keys, staying in the kitchen', () => {
    const w = world(example('cat-vs-broccoli'));
    const start = playerOf(w);
    play(w, 30, ['primary'], { x: start.x, y: start.y - 400 });
    expect(playerOf(w).y).toBeCloseTo(start.y - 280 * 0.5, 0);
    play(w, 600, ['left']);
    expect(playerOf(w).x).toBe(playerOf(w).width / 2);
  });

  it('walks through decorations (no behaviors) but not through solids', () => {
    const run = (behaviors: GameManifest['entities'][string]['behaviors']) => {
      const m = example('cat-vs-broccoli');
      const start = m.scenes[0]!.spawns.find((s) => s.place === 'at' && s.entity === m.player)!;
      m.assets.crate = { kind: 'terrain' };
      m.entities.crate = { asset: 'crate', size: { width: 120, height: 40 }, behaviors };
      if (start.place === 'at')
        m.scenes[0]!.spawns.push({ place: 'at', entity: 'crate', x: start.x, y: start.y - 150 });
      const w = world(m);
      w.setCheat('invincible', true);
      const y = playerOf(w).y;
      play(w, 60, ['up']);
      return y - playerOf(w).y;
    };
    expect(run([])).toBeGreaterThan(200);
    expect(run([{ type: 'solid' }])).toBeLessThan(150);
  });
});

describe('tap-to-move and auto-runner in the world', () => {
  function withMovement(behavior: GameManifest['entities'][string]['behaviors'][number]) {
    const m = example('cat-vs-broccoli');
    m.entities.cat!.behaviors = [behavior];
    return m;
  }

  it('tap-to-move walks to a tap and stops there', () => {
    const w = world(withMovement({ type: 'tap-to-move', speed: 300 }));
    play(w, 1, ['primary'], { x: 200, y: 600 });
    play(w, 120);
    expect(playerOf(w)).toMatchObject({ x: 200, y: 600, vx: 0, vy: 0 });
  });

  it('auto-runner runs right, lands on the floor and jumps', () => {
    const w = world(withMovement({ type: 'auto-runner', speed: 200 }));
    play(w, 120);
    const runner = playerOf(w);
    expect(runner.y).toBe(1280 - runner.height / 2);
    expect(runner.x).toBeGreaterThan(360);
    play(w, 1, ['primary'], { x: 100, y: 1200 });
    play(w, 10);
    expect(playerOf(w).y).toBeLessThan(runner.y - 50);
  });
});
