import { describe, expect, it } from 'vitest';
import { validateGameManifest, type GameManifest } from '@sparkplay/spec';
import { generate, GENERATE_TOP_MARGIN, jumpProfile } from './generate.js';
import { loadManifest } from './manifest.js';
import { Rng } from './rng.js';
import { World } from './world.js';

/** A platformer with a platform, a coin, a flag and a spike to generate with. */
function manifest(
  movement: 'platformer' | 'auto-runner' | 'top-down' = 'platformer',
): GameManifest {
  return {
    manifestVersion: 1,
    title: 'Gen',
    assets: {
      hero: { kind: 'hero' },
      plat: { kind: 'terrain' },
      coin: { kind: 'collectible' },
      spike: { kind: 'hazard' },
    },
    entities: {
      hero: { asset: 'hero', size: { width: 50, height: 50 }, behaviors: [{ type: movement }] },
      plat: {
        asset: 'plat',
        size: { width: 160, height: 24 },
        behaviors: [{ type: 'solid', oneWay: true }],
      },
      coin: {
        asset: 'coin',
        size: { width: 30, height: 30 },
        behaviors: [{ type: 'collectible' }],
      },
      flag: { asset: 'coin', size: { width: 60, height: 60 }, behaviors: [] },
      spike: {
        asset: 'spike',
        size: { width: 40, height: 40 },
        behaviors: [{ type: 'hazard', effect: 'lose-game' }],
      },
    },
    player: 'hero',
    rules: { win: { type: 'reach-goal', entity: 'flag' } },
    scenes: [
      {
        id: 'tower',
        size: { width: 720, height: 3000 },
        camera: { follow: 'hero' },
        spawns: [{ place: 'at', entity: 'hero', x: 360, y: 2970 }],
        generate: [
          { type: 'platforms', platform: 'plat', count: 20, collectible: 'coin', goal: 'flag' },
        ],
      },
    ],
    hooks: [],
  };
}

describe('jumpProfile', () => {
  it('works out jump height, air time and speed from the movement settings', () => {
    const m = manifest();
    m.entities.hero!.behaviors = [
      { type: 'platformer', jumpStrength: 600, gravity: 1200, speed: 200 },
    ];
    expect(jumpProfile(m)).toEqual({ height: 150, airtime: 1, speed: 200 });
  });
});

describe('platforms', () => {
  const m = manifest();
  const gen = m.scenes[0]!.generate![0]!;
  const placed = generate(gen, m, { width: 720, height: 3000 }, { x: 360, y: 2970 }, new Rng(4));
  const plats = placed.filter((p) => p.entity === 'plat');
  const jump = jumpProfile(m);

  it('builds a tower where every step is reachable', () => {
    expect(plats.length).toBe(20);
    let prev = { x: 360, top: 3000 };
    for (const p of plats) {
      const top = p.y - 12;
      expect(prev.top - top).toBeLessThan(jump.height); // Rises less than a jump.
      // Edge-to-edge gap (0 when the platforms overlap) is within half a jump's reach.
      const edgeGap = Math.max(0, Math.abs(p.x - prev.x) - 160);
      expect(edgeGap).toBeLessThanOrEqual(jump.speed * jump.airtime * 0.5 + 1e-9);
      expect(p.x - 80).toBeGreaterThanOrEqual(0);
      expect(p.x + 80).toBeLessThanOrEqual(720);
      prev = { x: p.x, top };
    }
  });

  it('puts a collectible above each platform and the goal on the top one', () => {
    expect(placed.filter((p) => p.entity === 'coin')).toHaveLength(20);
    const goal = placed.find((p) => p.entity === 'flag')!;
    const top = plats.at(-1)!;
    expect(goal.x).toBe(top.x);
    expect(goal.y).toBeLessThan(top.y);
  });

  it('stops below the HUD when the scene is too short', () => {
    const short = generate(gen, m, { width: 720, height: 800 }, { x: 360, y: 770 }, new Rng(4));
    const tops = short.filter((p) => p.entity === 'plat').map((p) => p.y - 12);
    expect(tops.length).toBeLessThan(20);
    for (const t of tops) expect(t).toBeGreaterThan(GENERATE_TOP_MARGIN);
  });

  it('is the same for the same seed and different for another', () => {
    const again = generate(gen, m, { width: 720, height: 3000 }, { x: 360, y: 2970 }, new Rng(4));
    const other = generate(gen, m, { width: 720, height: 3000 }, { x: 360, y: 2970 }, new Rng(5));
    expect(again).toEqual(placed);
    expect(other).not.toEqual(placed);
  });
});

describe('obstacles', () => {
  const m = manifest('auto-runner');
  const gen = {
    type: 'obstacles',
    obstacle: 'spike',
    count: 30,
    collectible: 'coin',
    goal: 'flag',
  } as const;
  const placed = generate(gen, m, { width: 8000, height: 1280 }, { x: 100, y: 1255 }, new Rng(9));
  const spikes = placed.filter((p) => p.entity === 'spike');
  const jump = jumpProfile(m);

  it('spaces obstacles further apart than one jump, on the ground', () => {
    expect(spikes.length).toBeGreaterThan(5);
    for (let i = 1; i < spikes.length; i++) {
      expect(spikes[i]!.x - spikes[i - 1]!.x).toBeGreaterThan(jump.speed * jump.airtime + 40);
    }
    for (const s of spikes) expect(s.y).toBe(1280 - 20);
    // At least 2.5 s of running before the first obstacle.
    expect(spikes[0]!.x).toBeGreaterThanOrEqual(100 + jump.speed * 2.5);
  });

  it('floats collectibles at a reachable height and ends with the goal', () => {
    for (const c of placed.filter((p) => p.entity === 'coin')) {
      expect(1280 - c.y).toBeLessThan(jump.height);
    }
    expect(placed.at(-1)).toEqual({ entity: 'flag', x: 8000 - 150, y: 1280 - 30 });
  });
});

describe('in the world and in validation', () => {
  it('generates when the scene loads, the same for the same seed', () => {
    const a = new World(loadManifest(manifest()), { seed: 3 }).getState().entities;
    const b = new World(loadManifest(manifest()), { seed: 3 }).getState().entities;
    expect(a.filter((e) => e.entity === 'plat')).toHaveLength(20);
    expect(a).toEqual(b);
  });

  it('counts generated goals as present and checks the generator settings', () => {
    expect(validateGameManifest(manifest()).ok).toBe(true);
    const errors = (m: GameManifest) => {
      const r = validateGameManifest(m);
      return r.ok ? [] : r.errors;
    };
    expect(errors(manifest('top-down'))[0]).toMatch(/needs a player that can jump/);
    const notSolid = manifest();
    notSolid.scenes[0]!.generate = [{ type: 'platforms', platform: 'coin', count: 3 }];
    expect(errors(notSolid)).toContainEqual(
      expect.stringMatching(/"coin" needs a "solid" behavior/),
    );
    const typo = manifest();
    typo.scenes[0]!.generate = [{ type: 'platforms', platform: 'plat', count: 3, goal: 'flg' }];
    expect(errors(typo)).toContainEqual(
      expect.stringMatching(/Unknown entity "flg"\. Did you mean "flag"\?/),
    );
  });
});
