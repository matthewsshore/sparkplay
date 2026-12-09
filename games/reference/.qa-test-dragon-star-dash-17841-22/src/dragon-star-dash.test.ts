/**
 * Dragon Star Dash, played headless with the real manifest and scripts: it can be won by
 * actually flying (input only), it can be lost, and the rainbow sneeze works.
 */
import { describe, expect, it } from 'vitest';
import { loadManifest, World } from '@sparkplay/sdk/headless';
import manifestJson from './manifest.json';
import { RAINBOW_SECONDS, scripts, STARS_PER_RAINBOW } from './scripts';

const manifest = loadManifest(manifestJson);
const newGame = (seed = 1) => new World(manifest, { seed, scripts });
const stars = (w: World) => w.getState().entities.filter((e) => e.entity === 'star');
const rainbows = (w: World) => w.getState().entities.filter((e) => e.entity === 'rainbow');

/** Collects one star by teleporting onto it. */
function grabStar(w: World): void {
  for (let i = 0; i < 600 && stars(w).length === 0; i++) w.step(); // Wait for the spawner.
  const star = stars(w)[0]!;
  w.teleportPlayer(star.x, star.y);
  w.step();
}

/**
 * A simple bot that plays with input only: steer toward the nearest star with left/right,
 * and flap (a fresh `primary` press) whenever the dragon is below it and not already rising.
 */
function botStep(w: World, flappedLastStep: boolean): boolean {
  const dragon = w.player!;
  const nearest = stars(w).sort(
    (a, b) =>
      Math.hypot(a.x - dragon.x, a.y - dragon.y) - Math.hypot(b.x - dragon.x, b.y - dragon.y),
  )[0];
  const actions: string[] = [];
  let flap = false;
  if (nearest) {
    if (nearest.x > dragon.x + 15) actions.push('right');
    if (nearest.x < dragon.x - 15) actions.push('left');
    flap = !flappedLastStep && dragon.y > nearest.y + 10 && dragon.vy > -60;
  }
  if (flap) actions.push('primary');
  w.setInput(actions);
  w.step();
  return flap;
}

describe('Dragon Star Dash', () => {
  it('has a valid manifest and starts with 6 stars, 2 clouds and 3 lives', () => {
    const w = newGame();
    expect(stars(w)).toHaveLength(6);
    expect(w.getState().entities.filter((e) => e.entity === 'storm-cloud')).toHaveLength(2);
    expect(w.getState()).toMatchObject({ lives: 3, score: 0, status: 'playing' });
  });

  it('can be won by flying (input only) in a few minutes', () => {
    const w = newGame(7);
    w.setCheat('invincible', true); // This test is about reaching stars, not dodging.
    let flapped = false;
    for (let i = 0; i < 60 * 300 && w.status === 'playing'; i++) flapped = botStep(w, flapped);
    const state = w.getState();
    expect(state).toMatchObject({ status: 'won', score: 50 });
    expect(state.time).toBeLessThan(300);
    expect(state.time).toBeGreaterThan(30); // Not over in seconds.
  });

  it('keeps clouds patrolling and the spawner topping stars up to 8', () => {
    const w = newGame();
    w.setCheat('invincible', true);
    w.teleportPlayer(60, 200);
    const cloudXs = new Set<number>();
    for (let i = 0; i < 60 * 20; i++) {
      w.step();
      for (const c of w.getState().entities.filter((e) => e.entity === 'storm-cloud')) {
        cloudXs.add(Math.round(c.x / 50));
      }
    }
    expect(cloudXs.size).toBeGreaterThan(5);
    expect(stars(w).length).toBeLessThanOrEqual(6 + 8);
    expect(stars(w).length).toBeGreaterThanOrEqual(8);
  });

  it('is lost after hitting storm clouds three times', () => {
    const w = newGame();
    for (let hit = 0; hit < 3; hit++) {
      const cloud = w.getState().entities.find((e) => e.entity === 'storm-cloud')!;
      w.teleportPlayer(cloud.x, cloud.y);
      w.step();
      w.teleportPlayer(60, 1200);
      for (let i = 0; i < 130; i++) w.step();
    }
    expect(w.getState()).toMatchObject({ lives: 0, status: 'lost', loseReason: 'out-of-lives' });
  });

  it('sneezes a rainbow when the 10th star in a row is collected, which floats away', () => {
    const w = newGame();
    w.setCheat('invincible', true);
    // One teleport can grab two overlapping stars, so watch the count instead of the grabs.
    const collected = () => w.getState().collected.star ?? 0;
    while (collected() < STARS_PER_RAINBOW) {
      expect(rainbows(w)).toHaveLength(0);
      grabStar(w);
    }
    expect(rainbows(w)).toHaveLength(1);
    const y0 = rainbows(w)[0]!.y;
    for (let i = 0; i < 30; i++) w.step();
    expect(rainbows(w)[0]!.y).toBeLessThan(y0);
    for (let i = 0; i < RAINBOW_SECONDS * 60; i++) w.step();
    expect(rainbows(w)).toHaveLength(0);
  });

  it('starts the streak over after losing a life', () => {
    const w = newGame();
    w.setCheat('invincible', true); // So grabbing a star under a cloud doesn't cost a life.
    const collected = () => w.getState().collected.star ?? 0;
    while (collected() < STARS_PER_RAINBOW - 2) grabStar(w);
    expect(rainbows(w)).toHaveLength(0);
    w.setCheat('invincible', false);
    w.teleportPlayer(60, 1200);
    w.step();
    const cloud = w.getState().entities.find((e) => e.entity === 'storm-cloud')!;
    w.teleportPlayer(cloud.x, cloud.y);
    w.step();
    expect(w.getState().lives).toBe(2);
    w.setCheat('invincible', true);
    w.teleportPlayer(60, 1200);
    for (let i = 0; i < 100; i++) w.step();
    // Without the reset, the next 2 stars would complete 10 in a row.
    const before = collected();
    while (collected() < before + 2) grabStar(w);
    expect(rainbows(w)).toHaveLength(0);
  });
});
