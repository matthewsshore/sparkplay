import { describe, expect, it } from 'vitest';
import type { GameManifest } from '@sparkplay/spec';
import {
  FOLLOW_DEFAULT_DISTANCE,
  FOLLOW_DEFAULT_SPEED,
  followMove,
  followSpot,
  headingOf,
  startHeading,
} from './follow.js';
import { loadManifest } from './manifest.js';
import { World } from './world.js';

const follow = { type: 'follow' } as const;
const scene = { width: 2000, height: 2000 };
const box = (x: number, y: number, size = 40) => ({ x, y, width: size, height: size });
const moving = (x: number, y: number, vx: number, vy: number) => ({ ...box(x, y), vx, vy });

describe('headingOf', () => {
  it('faces the way the leader moves, else the way it last moved', () => {
    expect(headingOf(moving(0, 0, -200, 0), 'side', { x: 1, y: 0 })).toEqual({ x: -1, y: 0 });
    expect(headingOf(moving(0, 0, 0, 0), 'side', { x: -1, y: 0 })).toEqual({ x: -1, y: 0 });
    // Falling straight down doesn't turn a side-on leader around.
    expect(headingOf(moving(0, 0, 0, 500), 'side', { x: 1, y: 0 })).toEqual({ x: 1, y: 0 });
    const walk = headingOf(moving(0, 0, 0, 300), 'walk', startHeading('walk'));
    expect(walk).toEqual({ x: 0, y: 1 });
    expect(startHeading('walk')).toEqual({ x: 0, y: -1 });
    expect(startHeading('side')).toEqual({ x: 1, y: 0 });
  });
});

describe('followSpot', () => {
  it('is behind the leader: along x side-on, on the floor', () => {
    const spot = followSpot(
      follow,
      box(0, 0, 30),
      box(500, 400),
      { x: 1, y: 0 },
      'side',
      scene,
      420,
    );
    expect(spot).toEqual({ x: 500 - FOLLOW_DEFAULT_DISTANCE, y: 405 });
    // Flying: at the leader's height.
    const air = followSpot(follow, box(0, 0), box(500, 300), { x: -1, y: 0 }, 'air', scene);
    expect(air).toEqual({ x: 500 + FOLLOW_DEFAULT_DISTANCE, y: 300 });
  });

  it('walking around, behind the way the leader walks', () => {
    const spot = followSpot(
      { ...follow, distance: 100 },
      box(0, 0),
      box(500, 500),
      { x: 0, y: -1 },
      'walk',
      scene,
    );
    expect(spot).toEqual({ x: 500, y: 600 });
  });

  it('stays inside the scene', () => {
    const spot = followSpot(follow, box(0, 0), box(30, 30), { x: 1, y: 0 }, 'air', scene);
    expect(spot).toEqual({ x: 20, y: 30 });
  });
});

describe('followMove', () => {
  it('eases toward its place, never past it', () => {
    const v = followMove(follow, { x: 0, y: 0 }, { x: 50, y: 0 }, moving(120, 0, 0, 0));
    expect(v.vx).toBeGreaterThan(0);
    expect(v.vx / 60).toBeLessThan(50);
    expect(v.vy).toBe(0);
  });

  it('goes no faster than its top speed, but always keeps up with its leader', () => {
    const far = followMove(follow, { x: 0, y: 0 }, { x: 400, y: 0 }, moving(470, 0, 100, 0));
    expect(far.vx).toBe(FOLLOW_DEFAULT_SPEED);
    const fast = followMove(follow, { x: 0, y: 0 }, { x: 400, y: 0 }, moving(470, 0, 600, 0));
    expect(fast.vx).toBeGreaterThan(600);
  });

  it('stands still in place, and beside a resting leader', () => {
    expect(followMove(follow, { x: 0, y: 0 }, { x: 2, y: 0 }, moving(70, 0, 300, 0))).toEqual({
      vx: 0,
      vy: 0,
    });
    // The leader stopped with the pet in front of it: it doesn't walk around it.
    expect(followMove(follow, { x: 60, y: 0 }, { x: -70, y: 0 }, moving(0, 0, 0, 0))).toEqual({
      vx: 0,
      vy: 0,
    });
  });

  it('hops to its place when far behind', () => {
    const v = followMove(follow, { x: 0, y: 0 }, { x: 1500, y: 0 }, moving(1570, 0, 0, 0));
    expect(v).toEqual({ vx: 0, vy: 0, hop: { x: 1500, y: 0 } });
  });
});

/** A hero with a pup (and a kitten) that follow it. */
function petManifest(move: 'top-down' | 'platformer' | 'flying', kitten = false): GameManifest {
  return loadManifest({
    manifestVersion: 1,
    title: 'Pets',
    assets: { hero: { kind: 'hero' }, pup: { kind: 'hero' }, floor: { kind: 'terrain' } },
    entities: {
      hero: { asset: 'hero', size: { width: 40, height: 40 }, behaviors: [{ type: move }] },
      pup: { asset: 'pup', size: { width: 30, height: 30 }, behaviors: [{ type: 'follow' }] },
      kitten: { asset: 'pup', size: { width: 30, height: 30 }, behaviors: [{ type: 'follow' }] },
      floor: { asset: 'floor', size: { width: 2000, height: 40 }, behaviors: [{ type: 'solid' }] },
    },
    player: 'hero',
    rules: { win: { type: 'survive', seconds: 60 } },
    scenes: [
      {
        id: 'park',
        size: { width: 2000, height: 1280 },
        camera: { follow: 'hero' },
        spawns: [
          { place: 'at', entity: 'floor', x: 1000, y: 1000 },
          { place: 'at', entity: 'hero', x: 400, y: 960 },
          { place: 'at', entity: 'pup', x: 300, y: 965 },
          ...(kitten ? [{ place: 'at' as const, entity: 'kitten', x: 200, y: 965 }] : []),
        ],
      },
    ],
    hooks: [],
  });
}

function hold(world: World, actions: string[], seconds: number) {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    world.setInput(actions);
    world.step();
  }
}
const find = (world: World, entity: string) => world.liveEntities.find((e) => e.entity === entity)!;

describe('the follow block in a game', () => {
  it('side-on, the pet trails behind the hero on the floor and turns round with it', () => {
    const world = new World(petManifest('platformer'), { seed: 1 });
    hold(world, ['right'], 2);
    const hero = find(world, 'hero');
    const pup = find(world, 'pup');
    expect(pup.x).toBeLessThan(hero.x - FOLLOW_DEFAULT_DISTANCE + 10);
    expect(hero.x - pup.x).toBeLessThan(FOLLOW_DEFAULT_DISTANCE + 100);
    // Standing on the floor with the hero.
    expect(pup.y + pup.height / 2).toBeCloseTo(980, 0);
    hold(world, ['left'], 2);
    expect(find(world, 'pup').x).toBeGreaterThan(find(world, 'hero').x);
  });

  it("doesn't jump when the hero jumps", () => {
    const world = new World(petManifest('platformer'), { seed: 1 });
    hold(world, [], 0.5);
    const floorY = find(world, 'pup').y;
    hold(world, ['up'], 0.2);
    expect(find(world, 'hero').y).toBeLessThan(floorY - 40);
    expect(find(world, 'pup').y).toBeCloseTo(floorY, 0);
  });

  it('walking around, it follows behind wherever the hero walks', () => {
    const world = new World(petManifest('top-down'), { seed: 1 });
    hold(world, ['up'], 2);
    let hero = find(world, 'hero');
    let pup = find(world, 'pup');
    expect(pup.y).toBeGreaterThan(hero.y + FOLLOW_DEFAULT_DISTANCE - 10);
    expect(Math.abs(pup.x - hero.x)).toBeLessThan(10);
    hold(world, ['right'], 2);
    hero = find(world, 'hero');
    pup = find(world, 'pup');
    expect(pup.x).toBeLessThan(hero.x - FOLLOW_DEFAULT_DISTANCE + 10);
  });

  it('several followers walk in a line', () => {
    const world = new World(petManifest('top-down', true), { seed: 1 });
    hold(world, ['right'], 3);
    const hero = find(world, 'hero');
    const pup = find(world, 'pup');
    const kitten = find(world, 'kitten');
    expect(kitten.x).toBeLessThan(pup.x - FOLLOW_DEFAULT_DISTANCE + 10);
    expect(pup.x).toBeLessThan(hero.x - FOLLOW_DEFAULT_DISTANCE + 10);
  });

  it('hops back beside the hero after a teleport', () => {
    const world = new World(petManifest('flying'), { seed: 1 });
    world.teleportPlayer(1700, 300);
    hold(world, [], 0.1);
    const hero = find(world, 'hero');
    expect(Math.abs(find(world, 'pup').x - hero.x)).toBeLessThan(FOLLOW_DEFAULT_DISTANCE + 20);
  });

  it('is deterministic: the same inputs put the pet in the same place', () => {
    const run = () => {
      const world = new World(petManifest('top-down', true), { seed: 7 });
      hold(world, ['up', 'left'], 1);
      hold(world, ['down'], 0.7);
      hold(world, [], 0.5);
      return world.liveEntities.map((e) => [e.entity, e.x, e.y]);
    };
    expect(run()).toEqual(run());
  });

  it("the player can't follow, and a follower doesn't also patrol or chase", () => {
    const manifest = petManifest('top-down');
    expect(() =>
      loadManifest({
        ...manifest,
        entities: {
          ...manifest.entities,
          hero: { ...manifest.entities.hero!, behaviors: [{ type: 'top-down' }, follow] },
        },
      }),
    ).toThrow(/can't follow itself/);
    expect(() =>
      loadManifest({
        ...manifest,
        entities: {
          ...manifest.entities,
          pup: { ...manifest.entities.pup!, behaviors: [follow, { type: 'chase' }] },
        },
      }),
    ).toThrow(/"follow" and "chase"/);
  });
});
