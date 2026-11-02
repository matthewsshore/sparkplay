import { describe, expect, it } from 'vitest';
import type { GameManifest } from '@sparkplay/spec';
import { loadManifest } from './manifest.js';
import { arenaManifest } from './test-manifests.js';
import { MESSAGE_SECONDS, World, type ScriptFn } from './world.js';

function arena(change: (m: GameManifest) => void, scripts: Record<string, ScriptFn> = {}) {
  const m = arenaManifest();
  m.assets.ding = { kind: 'sfx' };
  m.assets.ouch = { kind: 'sfx' };
  m.assets.tune = { kind: 'music' };
  m.entities.star!.behaviors = [{ type: 'collectible', points: 5, sfx: 'ding' }];
  m.entities.spike!.behaviors = [{ type: 'hazard', sfx: 'ouch' }];
  change(m);
  return new World(loadManifest(m), { seed: 1, scripts });
}
const run = (w: World, steps: number) => {
  for (let i = 0; i < steps; i++) w.step();
  return w.getState();
};

describe('scene intro and say', () => {
  it('shows intro lines one after another, then nothing', () => {
    const w = arena((m) => {
      m.scenes[0]!.intro = ['Help the hero!', 'Grab two stars.'];
    });
    expect(w.getState().message).toBe('Help the hero!');
    run(w, MESSAGE_SECONDS * 60);
    expect(w.getState().message).toBe('Grab two stars.');
    run(w, MESSAGE_SECONDS * 60);
    expect(w.getState().message).toBeNull();
  });

  it('lets scripts say something, replacing the current message', () => {
    const w = arena(
      (m) => {
        m.scenes[0]!.intro = ['Hello'];
        m.hooks = [{ on: 'collect', entity: 'star', script: 'cheer' }];
      },
      { cheer: (ctx) => ctx.say('Yay!', 1) },
    );
    run(w, 1);
    expect(w.getState().message).toBe('Yay!');
    run(w, 60);
    expect(w.getState().message).toBeNull();
  });

  it('rejects empty or long messages', () => {
    const say = (text: string) => () =>
      arena((m) => (m.hooks = [{ on: 'start', script: 's' }]), { s: (ctx) => ctx.say(text) });
    expect(say('')).toThrow(/say: text must be 1 to 80 characters/);
    expect(say('x'.repeat(81))).toThrow(/say: text must be/);
  });
});

describe('sounds, music and bursts', () => {
  it('plays a collectible sfx with a gold burst, and counts it', () => {
    const w = arena(() => {});
    w.drainEvents();
    run(w, 1);
    const events = w.drainEvents();
    expect(events.sounds).toEqual(['ding']);
    expect(events.bursts).toEqual([{ x: 100, y: 100, color: '#ffd43b' }]);
    expect(w.getState().sounds).toEqual({ ding: 1 });
    expect(w.drainEvents()).toEqual({ sounds: [], bursts: [] });
  });

  it('plays the hazard sfx only when the player is really hurt', () => {
    const w = arena(() => {});
    run(w, 1);
    w.teleportPlayer(300, 100);
    run(w, 30); // Hurt once, then invulnerable while standing in it.
    expect(w.getState().sounds.ouch).toBe(1);
  });

  it('starts the scene music when a scene starts', () => {
    const w = arena((m) => {
      m.scenes[0]!.music = 'tune';
    });
    expect(w.drainEvents().music).toBe('tune');
  });

  it('lets scripts play sounds and bursts (sfx slots only)', () => {
    const w = arena((m) => (m.hooks = [{ on: 'update', script: 'fx' }]), {
      fx: (ctx) => {
        ctx.playSound('ouch');
        ctx.burst(10, 20, '#00ff00');
      },
    });
    run(w, 1);
    const events = w.drainEvents();
    expect(events.sounds).toContain('ouch');
    expect(events.bursts).toContainEqual({ x: 10, y: 20, color: '#00ff00' });
    const bad = () =>
      arena((m) => (m.hooks = [{ on: 'start', script: 'fx' }]), {
        fx: (ctx) => ctx.playSound('tune'),
      });
    expect(bad).toThrow(/playSound: "tune" is not an sfx slot/);
  });

  it('never changes the game: draining events or not gives the same state', () => {
    const a = arena(() => {});
    const b = arena(() => {});
    for (let i = 0; i < 100; i++) {
      a.step();
      b.step();
      a.drainEvents();
    }
    expect(a.getState()).toEqual(b.getState());
  });
});
