import { describe, expect, it } from 'vitest';
import type { GameManifest } from '@sparkplay/spec';
import { loadManifest } from './manifest.js';
import { arenaManifest } from './test-manifests.js';
import { SPAWNER_DEFAULT_MAX, STRAY_MARGIN, World } from './world.js';

function world(manifest: GameManifest, seed = 1) {
  return new World(loadManifest(manifest), { seed });
}
function run(w: World, steps: number) {
  for (let i = 0; i < steps; i++) w.step();
  return w.getState();
}
const count = (w: World, entity: string) =>
  w.getState().entities.filter((e) => e.entity === entity).length;

/** The arena with a star spawner (no stars placed by hand). */
function withSpawner(spawner: Record<string, unknown>): GameManifest {
  const m = arenaManifest();
  m.rules.win = { type: 'collect', entity: 'star', count: 99 };
  m.entities['star-maker'] = {
    behaviors: [{ type: 'spawner', entity: 'star', every: 1, ...spawner } as never],
  };
  m.scenes = [
    {
      id: 'one',
      spawns: [
        { place: 'at', entity: 'hero', x: 100, y: 100 },
        { place: 'at', entity: 'star-maker', x: 400, y: 800 },
      ],
    },
  ];
  return m;
}

describe('patrol', () => {
  it('moves back and forth around its spawn point and never leaves its path', () => {
    const m = arenaManifest();
    m.entities.spike!.behaviors.push({ type: 'patrol', distance: 200, speed: 120 });
    const w = world(m);
    const xs: number[] = [];
    for (let i = 0; i < 600; i++) {
      w.setCheat('invincible', true);
      w.step();
      xs.push(w.getState().entities.find((e) => e.entity === 'spike')!.x);
    }
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(200 - 1e-9);
    expect(Math.max(...xs)).toBeLessThanOrEqual(400 + 1e-9);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(195);
  });

  it('can patrol up and down', () => {
    const m = arenaManifest();
    m.entities.flag!.behaviors.push({ type: 'patrol', axis: 'y', distance: 100 });
    const w = world(m);
    run(w, 30);
    const flag = w.getState().entities.find((e) => e.entity === 'flag')!;
    expect(flag.x).toBe(500);
    expect(flag.y).toBeCloseTo(150);
  });
});

describe('spawner', () => {
  it('around the player: copies appear ahead of it, and ones left far behind are cleared', () => {
    const m = withSpawner({ around: { min: 150, max: 400 }, max: 4 });
    m.scenes[0]!.size = { width: 6000, height: 1000 };
    m.scenes[0]!.camera = { follow: 'hero' };
    m.scenes[0]!.spawns[0] = { place: 'at', entity: 'hero', x: 300, y: 500 };
    const w = world(m);
    const stars = () => w.getState().entities.filter((e) => e.entity === 'star');
    const hero = () => w.getState().entities.find((e) => e.entity === 'hero')!;
    // Standing still: copies anywhere round the hero, within the ring.
    run(w, 60 * 4);
    for (const s of stars()) {
      const d = Math.hypot(s.x - hero().x, s.y - hero().y);
      expect(d).toBeGreaterThanOrEqual(150 - 1);
      expect(d).toBeLessThanOrEqual(400 + 1);
    }
    // Walking right a long way: the old copies are cleared and new ones appear ahead.
    for (let i = 0; i < 60 * 20; i++) {
      w.setInput(['right']);
      w.setCheat('invincible', true);
      w.step();
    }
    expect(hero().x).toBeGreaterThan(3000);
    expect(stars().length).toBeGreaterThan(0);
    expect(stars().every((s) => s.x > hero().x - 1100)).toBe(true);
    expect(stars().filter((s) => s.x > hero().x).length).toBeGreaterThan(0);
  });

  it('around the player: never puts a copy inside a solid thing (it would be out of reach)', () => {
    const m = withSpawner({ around: { min: 150, max: 400 }, max: 6 });
    m.scenes[0]!.size = { width: 2000, height: 2000 };
    m.scenes[0]!.camera = { follow: 'hero' };
    m.scenes[0]!.spawns[0] = { place: 'at', entity: 'hero', x: 1000, y: 1000 };
    // A big wall to the right of the hero, covering much of the ring copies appear in.
    m.assets.wall = { kind: 'terrain' };
    m.entities.wall = {
      asset: 'wall',
      size: { width: 400, height: 800 },
      behaviors: [{ type: 'solid' }],
    };
    m.scenes[0]!.spawns.push({ place: 'at', entity: 'wall', x: 1400, y: 1000 });
    for (const seed of [1, 2, 3, 4]) {
      const w = world(m, seed);
      run(w, 60 * 8);
      const stars = w.getState().entities.filter((e) => e.entity === 'star');
      expect(stars.length).toBeGreaterThan(2);
      // Each star's box is clear of the wall's (1200..1600 across, 600..1400 down).
      for (const s of stars)
        expect(
          s.x + s.width / 2 <= 1200 || s.y + s.height / 2 <= 600 || s.y - s.height / 2 >= 1400,
        ).toBe(true);
    }
  });

  it('makes a copy every `every` seconds at its own position', () => {
    const w = world(withSpawner({}));
    expect(run(w, 59).entities.some((e) => e.entity === 'star')).toBe(false);
    const star = run(w, 1).entities.find((e) => e.entity === 'star')!;
    expect(star).toMatchObject({ x: 400, y: 800 });
    run(w, 120);
    expect(count(w, 'star')).toBe(3);
  });

  it('keeps at most `max` copies alive (default 10), and refills after collecting', () => {
    const w = world(withSpawner({ max: 2 }));
    run(w, 600);
    expect(count(w, 'star')).toBe(2);
    w.teleportPlayer(400, 800); // Collects the stars sitting on the spawner.
    run(w, 1);
    expect(count(w, 'star')).toBe(0);
    w.teleportPlayer(100, 100);
    run(w, 120);
    expect(count(w, 'star')).toBe(2);

    const lots = world(withSpawner({ every: 0.1 }));
    run(lots, 600);
    expect(count(lots, 'star')).toBe(SPAWNER_DEFAULT_MAX);
  });

  it('places copies at seeded random points in its area, with a starting velocity', () => {
    const area = { x: 100, y: 300, width: 400, height: 200 };
    const w = world(withSpawner({ area, velocity: { x: 0, y: 30 } }));
    run(w, 300);
    const stars = w.getState().entities.filter((e) => e.entity === 'star');
    expect(stars.length).toBe(5);
    for (const s of stars) {
      expect(s.x).toBeGreaterThanOrEqual(100);
      expect(s.x).toBeLessThan(500);
      expect(s.vy).toBe(30);
    }
    const again = world(withSpawner({ area, velocity: { x: 0, y: 30 } }));
    expect(run(again, 300).entities).toEqual(w.getState().entities);
    const other = world(withSpawner({ area, velocity: { x: 0, y: 30 } }), 2);
    expect(run(other, 300).entities).not.toEqual(w.getState().entities);
  });
});

describe('strays', () => {
  it('removes entities that drift far outside the scene', () => {
    const m = withSpawner({ velocity: { x: 0, y: 600 } });
    const w = world(m);
    run(w, 60);
    expect(count(w, 'star')).toBe(1);
    // From y = 800 at 600 px/s it is fully past 1280 + margin after about 1.2 s.
    const stepsToLeave = Math.ceil(((1280 + STRAY_MARGIN + 10 - 800) / 600) * 60);
    run(w, stepsToLeave);
    expect(
      w.getState().entities.some((e) => e.entity === 'star' && e.y > 1280 + STRAY_MARGIN + 10),
    ).toBe(false);
  });
});
