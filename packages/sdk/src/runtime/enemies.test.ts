import { describe, expect, it } from 'vitest';
import type { Behavior, GameManifest } from '@sparkplay/spec';
import {
  aimVelocity,
  CHASE_DEFAULT_SPEED,
  chaseVelocity,
  newWavesState,
  SHOOT_DEFAULT_SPEED,
  wavesStep,
} from './enemies.js';
import { loadManifest } from './manifest.js';
import { POWER_UP_DEFAULT_SECONDS } from './powerups.js';
import { arenaManifest } from './test-manifests.js';
import { World } from './world.js';

describe('chaseVelocity', () => {
  const chase = { type: 'chase' } as const;
  it('heads for the player at its speed', () => {
    expect(chaseVelocity(chase, { x: 0, y: 0 }, { x: 0, y: 100 })).toEqual({
      x: 0,
      y: CHASE_DEFAULT_SPEED,
    });
  });
  it('only chases within range', () => {
    expect(chaseVelocity({ ...chase, range: 50 }, { x: 0, y: 0 }, { x: 0, y: 100 })).toBeNull();
    expect(chaseVelocity(chase, { x: 0, y: 0 }, undefined)).toBeNull();
  });
});

describe('aimVelocity', () => {
  const shoot = { type: 'shoot', projectile: 'b', every: 1 } as const;
  it('aims at the player by default, or in a fixed direction', () => {
    expect(aimVelocity(shoot, { x: 0, y: 0 }, { x: 300, y: 0 })).toEqual({
      x: SHOOT_DEFAULT_SPEED,
      y: 0,
    });
    expect(aimVelocity({ ...shoot, aim: 'down', speed: 50 }, { x: 0, y: 0 }, undefined)).toEqual({
      x: 0,
      y: 50,
    });
  });
});

describe('wavesStep', () => {
  const waves: Extract<Behavior, { type: 'waves' }> = {
    type: 'waves',
    entity: 'bug',
    waves: [{ count: 2, every: 0.5 }, { count: 1 }],
    pause: 1,
  };
  it('waits, sends each wave, pauses between waves, and stops after the last', () => {
    let state = newWavesState(waves, 0);
    const sentAt: number[] = [];
    for (let step = 0; step <= 600; step++) {
      const r = wavesStep(waves, state, step);
      state = r.state;
      if (r.send) sentAt.push(step);
    }
    expect(sentAt).toEqual([60, 90, 150]);
    expect(state.done).toBe(true);
  });
  it('repeats when asked', () => {
    let state = newWavesState({ ...waves, repeat: true }, 0);
    let sent = 0;
    for (let step = 0; step <= 600; step++) {
      const r = wavesStep({ ...waves, repeat: true }, state, step);
      state = r.state;
      if (r.send) sent++;
    }
    expect(sent).toBeGreaterThan(6);
  });
});

/** The arena with a few enemy and power-up entities added (one scene, no star win). */
function arena(extra: (m: GameManifest) => void): World {
  const m = arenaManifest();
  m.rules.win = { type: 'survive', seconds: 600 };
  m.scenes = [m.scenes[0]!];
  extra(m);
  return new World(loadManifest(m), { seed: 1 });
}
const find = (w: World, entity: string) => w.getState().entities.filter((e) => e.entity === entity);
const run = (w: World, steps: number) => {
  for (let i = 0; i < steps; i++) w.step();
  return w.getState();
};

describe('enemies in the world', () => {
  it('chasers close in on the player', () => {
    const w = arena((m) => {
      m.entities.spike!.behaviors.push({ type: 'chase', speed: 60 });
    });
    w.setCheat('invincible', true);
    const before = find(w, 'spike')[0]!.x;
    run(w, 60);
    expect(find(w, 'spike')[0]!.x).toBeCloseTo(before - 60, 0);
  });

  it('shooters fire projectiles that vanish when they hit the player', () => {
    const w = arena((m) => {
      m.assets.ball = { kind: 'hazard' };
      m.entities.ball = {
        asset: 'ball',
        size: { width: 20, height: 20 },
        behaviors: [{ type: 'hazard' }],
      };
      m.entities.flag!.behaviors.push({ type: 'shoot', projectile: 'ball', every: 1, speed: 400 });
      m.scenes[0]!.spawns = m.scenes[0]!.spawns.filter((s) => s.entity !== 'spike');
    });
    run(w, 60);
    expect(find(w, 'ball')).toHaveLength(1);
    run(w, 60); // It flew 400 px left into the hero at x = 100 and vanished; a new one is out.
    expect(w.getState().lives).toBe(2);
    expect(find(w, 'ball').every((b) => b.x > 300)).toBe(true);
  });

  it('waves send their groups', () => {
    const w = arena((m) => {
      m.entities.maker = {
        behaviors: [
          { type: 'waves', entity: 'spike', waves: [{ count: 3, every: 0.2 }], pause: 0.5 },
        ],
      };
      m.scenes[0]!.spawns.push({ place: 'at', entity: 'maker', x: 600, y: 900 });
    });
    w.setCheat('invincible', true);
    const before = find(w, 'spike').length;
    run(w, 30 + 24 + 1);
    expect(find(w, 'spike').length).toBe(before + 3);
    run(w, 600);
    expect(find(w, 'spike').length).toBe(before + 3);
  });
});

describe('power-ups', () => {
  function withPowerUp(
    effect: 'speed' | 'shield' | 'magnet' | 'double-points' | 'extra-life' | 'big-jump',
  ) {
    return arena((m) => {
      m.assets.gem = { kind: 'collectible' };
      m.entities.gem = {
        asset: 'gem',
        size: { width: 30, height: 30 },
        behaviors: [{ type: 'power-up', effect }],
      };
      m.scenes[0]!.spawns.push({ place: 'at', entity: 'gem', x: 100, y: 300 });
    });
  }
  const grab = (w: World) => {
    w.teleportPlayer(100, 300);
    run(w, 1);
  };

  it('are removed when touched and last their seconds', () => {
    const w = withPowerUp('speed');
    grab(w);
    expect(find(w, 'gem')).toHaveLength(0);
    expect(w.getState().powerUps).toEqual({ speed: POWER_UP_DEFAULT_SECONDS });
    run(w, POWER_UP_DEFAULT_SECONDS * 60);
    expect(w.getState().powerUps).toEqual({});
  });

  it('speed makes the player faster', () => {
    const w = withPowerUp('speed');
    grab(w);
    w.setInput(['right']);
    run(w, 30);
    expect(w.player!.x).toBeCloseTo(100 + 260 * 1.5 * 0.5, 0);
  });

  it('shield stops hazards from hurting', () => {
    const w = withPowerUp('shield');
    grab(w);
    w.teleportPlayer(300, 100);
    run(w, 1);
    expect(w.getState().lives).toBe(3);
  });

  it('double-points doubles collectible points', () => {
    const w = withPowerUp('double-points');
    grab(w);
    w.teleportPlayer(100, 600);
    run(w, 1);
    expect(w.getState().score).toBe(10); // The 5-point star, doubled.
  });

  it('magnet pulls nearby collectibles in', () => {
    const w = withPowerUp('magnet');
    grab(w);
    w.teleportPlayer(100, 450); // The star at (100, 600) is 150 px away.
    run(w, 30);
    expect(w.getState().collected.star).toBe(1);
  });

  it('extra-life adds a life at once', () => {
    const w = withPowerUp('extra-life');
    grab(w);
    expect(w.getState()).toMatchObject({ lives: 4, powerUps: {} });
  });
});
