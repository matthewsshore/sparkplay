import { describe, expect, it, vi } from 'vitest';
import { validateGameManifest, type GameManifest } from '@sparkplay/spec';
import { loadManifest } from './manifest.js';
import { arenaManifest } from './test-manifests.js';
import { STOMP_BOUNCE, World, type ScriptFn } from './world.js';

/** A platformer arena with a stompable/shootable bug on the ground and a defeat win. */
function arena(change: (m: GameManifest) => void = () => {}): GameManifest {
  const m = arenaManifest();
  m.entities.hero!.behaviors = [{ type: 'platformer' }];
  m.assets.bug = { kind: 'enemy' };
  m.entities.bug = {
    asset: 'bug',
    size: { width: 50, height: 40 },
    behaviors: [{ type: 'hazard' }, { type: 'defeatable', points: 3 }],
  };
  m.rules.win = { type: 'defeat', entity: 'bug', count: 1 };
  m.scenes = [
    {
      id: 'one',
      spawns: [
        { place: 'at', entity: 'hero', x: 100, y: 1260 },
        { place: 'at', entity: 'bug', x: 400, y: 1260 },
      ],
    },
  ];
  change(m);
  return m;
}
const world = (m: GameManifest, scripts: Record<string, ScriptFn> = {}) =>
  new World(loadManifest(m), { seed: 1, scripts });

describe('stomping', () => {
  it('landing on a defeatable enemy defeats it, scores and bounces the player', () => {
    const manifest = arena((m) => {
      m.rules.win = { type: 'defeat', entity: 'bug', count: 2 };
      m.scenes[0]!.spawns.push({ place: 'at', entity: 'bug', x: 600, y: 1260 });
      m.hooks = [{ on: 'defeat', entity: 'bug', script: 'squish' }];
    });
    const squish = vi.fn<ScriptFn>();
    const w = world(manifest, { squish });
    w.teleportPlayer(400, 1150); // Above the bug; gravity brings the hero down onto it.
    let bounced = false;
    for (let i = 0; i < 60 && !bounced; i++) {
      w.step();
      bounced = w.player!.vy < 0;
    }
    expect(bounced).toBe(true);
    expect(w.player!.vy).toBeGreaterThan(-STOMP_BOUNCE - 30);
    expect(w.getState()).toMatchObject({
      lives: 3,
      score: 3,
      defeated: { bug: 1 },
      status: 'playing',
    });
    expect(squish).toHaveBeenCalledOnce();
  });

  it('walking into it from the side still hurts', () => {
    const w = world(arena());
    for (let i = 0; i < 120; i++) {
      w.setInput(['right']);
      w.step();
    }
    expect(w.getState().lives).toBe(2);
    expect(w.getState().defeated).toEqual({});
  });

  it('can be limited to shots only', () => {
    const w = world(
      arena((m) => {
        m.entities.bug!.behaviors[1] = { type: 'defeatable', by: ['shot'] };
      }),
    );
    w.teleportPlayer(400, 1150);
    for (let i = 0; i < 60; i++) w.step();
    expect(w.getState().defeated).toEqual({});
    expect(w.getState().lives).toBe(2);
  });
});

describe('blaster', () => {
  function shooter(aim: 'right' | 'nearest' | 'up') {
    return arena((m) => {
      m.assets.zap = { kind: 'ui' };
      m.entities.zap = { asset: 'zap', size: { width: 16, height: 16 }, behaviors: [] };
      m.entities.hero!.behaviors.push({ type: 'blaster', projectile: 'zap', every: 0.5, aim });
    });
  }

  it('auto-fires and its shots defeat what they hit, winning a defeat goal', () => {
    const w = world(shooter('right'));
    for (let i = 0; i < 120 && w.status === 'playing'; i++) w.step();
    expect(w.getState()).toMatchObject({ status: 'won', defeated: { bug: 1 }, score: 3 });
  });

  it('aims at the nearest defeatable enemy', () => {
    const w = world(shooter('nearest'));
    for (let i = 0; i < 120 && w.status === 'playing'; i++) w.step();
    expect(w.status).toBe('won');
  });

  it('shots fired upward miss an enemy on the ground and never hurt the player', () => {
    const w = world(shooter('up'));
    for (let i = 0; i < 120; i++) w.step();
    expect(w.getState()).toMatchObject({ status: 'playing', lives: 3, defeated: {} });
  });
});

describe('validation', () => {
  const errors = (m: GameManifest) => {
    const r = validateGameManifest(m);
    return r.ok ? [] : r.errors;
  };

  it('requires defeat targets to be defeatable', () => {
    const m = arena((x) => {
      x.entities.bug!.behaviors = [{ type: 'hazard' }];
    });
    expect(errors(m)).toContainEqual(expect.stringMatching(/needs a "defeatable" behavior/));
  });

  it('keeps blasters on the player', () => {
    const m = arena((x) => {
      x.assets.zap = { kind: 'ui' };
      x.entities.zap = { asset: 'zap', behaviors: [] };
      x.entities.bug!.behaviors.push({ type: 'blaster', projectile: 'zap' });
    });
    expect(errors(m)).toContainEqual(
      expect.stringMatching(/Only the player \("hero"\) can have a "blaster"/),
    );
  });
});
