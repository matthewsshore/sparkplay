import { describe, expect, it } from 'vitest';
import { resolveGameOptions } from '../config.js';
import { hudModel } from '../hud/hud-model.js';
import { GameSession } from '../session.js';
import { loadManifest } from './manifest.js';
import { arenaManifest } from './test-manifests.js';
import { World } from './world.js';

const manifest = () => loadManifest(arenaManifest());
const run = (w: World, steps: number) => {
  for (let i = 0; i < steps; i++) w.step();
  return w.getState();
};

describe('sneak peek', () => {
  it('ends when its time is up, with a countdown until then', () => {
    const w = new World(manifest(), { seed: 1, sneakPeek: { seconds: 30 } });
    w.setCheat('invincible', true);
    expect(w.getState()).toMatchObject({ peekSecondsLeft: 30, peekEndReason: null });
    expect(run(w, 60 * 10).peekSecondsLeft).toBe(20);
    const end = run(w, 60 * 20);
    expect(end).toMatchObject({ status: 'peek-over', peekEndReason: 'time', peekSecondsLeft: 0 });
    expect(run(w, 100).step).toBe(end.step); // Frozen after the peek.
  });

  it('is first level only: winning it ends the peek instead of loading the next scene', () => {
    const w = new World(manifest(), { seed: 1, sneakPeek: { seconds: 60 } });
    run(w, 1); // Collects the star on the hero.
    w.teleportPlayer(100, 600);
    const state = run(w, 1);
    expect(state).toMatchObject({
      status: 'peek-over',
      peekEndReason: 'level-done',
      sceneId: 'one',
      score: 10,
    });
  });

  it('can still be lost the normal way', () => {
    const m = arenaManifest();
    m.rules.lives = 1;
    const w = new World(loadManifest(m), { seed: 1, sneakPeek: { seconds: 60 } });
    w.teleportPlayer(300, 100);
    expect(run(w, 1)).toMatchObject({ status: 'lost', peekEndReason: null });
  });

  it('full games have no peek', () => {
    expect(new World(manifest(), { seed: 1 }).getState()).toMatchObject({ peekSecondsLeft: null });
  });

  it('rejects caps outside 30 to 120 seconds', () => {
    expect(() => new World(manifest(), { seed: 1, sneakPeek: { seconds: 10 } })).toThrow(
      /sneakPeek\.seconds must be from 30 to 120/,
    );
  });

  it('shows a peek end screen and a countdown in the HUD', () => {
    const w = new World(manifest(), { seed: 1, sneakPeek: { seconds: 30 } });
    w.setCheat('invincible', true);
    expect(hudModel(run(w, 60), w.manifest).peek).toEqual({ seconds: 29 });
    expect(hudModel(run(w, 60 * 30), w.manifest).end).toMatchObject({
      won: true,
      title: "Time's up!",
      subtitle: "That's the sneak peek!",
    });
  });

  it('keeps sneak-peek mode when playing again, and defaults to 75 s with sketch art', () => {
    const session = new GameSession(manifest(), {}, 1, { seconds: 40 });
    session.restart(2);
    expect(session.world.getState().peekSecondsLeft).toBe(40);
    expect(
      resolveGameOptions({ parent: 'g', manifest: arenaManifest(), sneakPeek: {} }).sneakPeek,
    ).toEqual({
      seconds: 75,
      sketch: true,
    });
    expect(
      resolveGameOptions({ parent: 'g', manifest: arenaManifest() }).sneakPeek,
    ).toBeUndefined();
  });
});
