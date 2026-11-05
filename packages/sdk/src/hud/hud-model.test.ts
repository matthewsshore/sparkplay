import { describe, expect, it } from 'vitest';
import type { GameManifest } from '@sparkplay/spec';
import { loadManifest } from '../runtime/manifest.js';
import { arenaManifest } from '../runtime/test-manifests.js';
import { World } from '../runtime/world.js';
import { hudModel } from './hud-model.js';

function model(manifest: GameManifest, steps = 0, before?: (w: World) => void) {
  const world = new World(loadManifest(manifest), { seed: 1 });
  before?.(world);
  for (let i = 0; i < steps; i++) world.step();
  return hudModel(world.getState(), world.manifest);
}

describe('hudModel', () => {
  it('shows score, hearts, collect progress and the level', () => {
    expect(model(arenaManifest(), 1)).toEqual({
      score: 5,
      lives: { left: 3, max: 3 },
      goal: { kind: 'collect', entity: 'star', done: 1, target: 2 },
      timer: null,
      level: { number: 1, count: 2 },
      powerUps: [],
      message: null,
      peek: null,
      end: null,
    });
  });

  it('hides hearts and the level when the game has neither', () => {
    const manifest = arenaManifest();
    delete manifest.rules.lives;
    manifest.entities.spike!.behaviors = [{ type: 'hazard', effect: 'lose-game' }];
    manifest.scenes = manifest.scenes.slice(0, 1);
    expect(model(manifest)).toMatchObject({ lives: null, level: null });
  });

  it('counts down a time limit in whole seconds', () => {
    const manifest = arenaManifest();
    manifest.rules.timeLimit = 30;
    expect(model(manifest).timer).toEqual({ seconds: 30, kind: 'time-limit' });
    expect(model(manifest, 1).timer).toEqual({ seconds: 30, kind: 'time-limit' });
    expect(model(manifest, 60).timer).toEqual({ seconds: 29, kind: 'time-limit' });
    expect(model(manifest, 61).timer?.seconds).toBe(29);
  });

  it('counts down a survive goal', () => {
    const manifest = arenaManifest();
    manifest.rules.win = { type: 'survive', seconds: 10 };
    expect(model(manifest, 120)).toMatchObject({
      goal: null,
      timer: { seconds: 8, kind: 'survive' },
    });
  });

  it('shows only one countdown in a sneak peek: the one that ends first', () => {
    const peekModel = (survive: number) => {
      const manifest = arenaManifest();
      manifest.rules.win = { type: 'survive', seconds: survive };
      const world = new World(loadManifest(manifest), { seed: 1, sneakPeek: { seconds: 60 } });
      return hudModel(world.getState(), world.manifest);
    };
    expect(peekModel(45)).toMatchObject({
      timer: { seconds: 45, kind: 'survive' },
      peek: { seconds: null },
    });
    expect(peekModel(90)).toMatchObject({ timer: null, peek: { seconds: 60 } });
  });

  it('shows score goals capped at the target', () => {
    const manifest = arenaManifest();
    manifest.rules.win = { type: 'score', points: 50 };
    expect(model(manifest, 1).goal).toEqual({ kind: 'score', done: 5, target: 50 });
  });

  it('shows the end screen when won', () => {
    const manifest = arenaManifest();
    manifest.rules.win = { type: 'score', points: 5 };
    manifest.scenes = manifest.scenes.slice(0, 1);
    expect(model(manifest, 1).end).toEqual({
      won: true,
      title: 'You did it!',
      subtitle: 'Great job!',
      score: 5,
    });
  });

  it('says why the game was lost', () => {
    const manifest = arenaManifest();
    manifest.rules.timeLimit = 5;
    expect(model(manifest, 300).end).toEqual({
      won: false,
      title: 'Oh no!',
      subtitle: "Time's up!",
      score: 5,
    });
    const lives = arenaManifest();
    lives.rules.lives = 1;
    const out = model(lives, 2, (w) => w.teleportPlayer(300, 100));
    expect(out.end?.subtitle).toBe('Out of lives');
    expect(out.lives).toEqual({ left: 0, max: 1 });
  });

  it('lists active power-ups with seconds left', () => {
    const m = arenaManifest();
    m.assets.gem = { kind: 'collectible' };
    m.entities.gem = {
      asset: 'gem',
      behaviors: [{ type: 'power-up', effect: 'magnet', seconds: 4 }],
    };
    m.scenes[0]!.spawns.push({ place: 'at', entity: 'gem', x: 100, y: 100 });
    expect(model(m, 1).powerUps).toEqual([{ effect: 'magnet', seconds: 4 }]);
  });
});
