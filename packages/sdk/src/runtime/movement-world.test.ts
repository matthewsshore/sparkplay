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
