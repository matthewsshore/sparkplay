import { describe, expect, it, vi } from 'vitest';
import type { GameManifest } from '@sparkplay/spec';
import { loadManifest } from './manifest.js';
import { HIT_INVULNERABLE_SECONDS } from './rules.js';
import { arenaManifest } from './test-manifests.js';
import { World, type ScriptFn } from './world.js';

/** Builds a world from a (validated) manifest. */
function world(manifest: GameManifest = arenaManifest(), scripts: Record<string, ScriptFn> = {}) {
  return new World(loadManifest(manifest), { seed: 1, scripts });
}

function run(w: World, steps: number) {
  for (let i = 0; i < steps; i++) w.step();
  return w.getState();
}

/** Teleports the player and runs one step (teleports apply on the next step). */
function moveTo(w: World, x: number, y: number) {
  w.teleportPlayer(x, y);
  return run(w, 1);
}

describe('collectibles', () => {
  it('collects on touch: removes it, adds points and counts it', () => {
    const w = world();
    expect(w.getState()).toMatchObject({ score: 0, lives: 3, status: 'playing', collected: {} });
    const state = run(w, 1);
    expect(state).toMatchObject({ score: 5, collected: { star: 1 } });
    expect(state.entities.filter((e) => e.entity === 'star')).toHaveLength(1);
  });

  it('fires collect hooks for that entity', () => {
    const manifest = arenaManifest();
    manifest.hooks = [{ on: 'collect', entity: 'star', script: 'yay' }];
    const scores: number[] = [];
    run(world(manifest, { yay: (ctx) => scores.push(ctx.score) }), 3);
    expect(scores).toEqual([5]);
  });

  it('defaults to 1 point', () => {
    const manifest = arenaManifest();
    manifest.entities.star!.behaviors = [{ type: 'collectible' }];
    expect(run(world(manifest), 1).score).toBe(1);
  });
});

describe('win conditions and scenes', () => {
  it('moves to the next scene when the win rule is met, keeping score and lives', () => {
    const w = world();
    run(w, 1);
    const state = moveTo(w, 100, 600);
    expect(state).toMatchObject({
      sceneId: 'two',
      sceneTime: 0,
      score: 10,
      lives: 3,
      collected: {},
      status: 'playing',
    });
  });

  it('wins the game after the last scene, fires win hooks and then stops', () => {
    const manifest = arenaManifest();
    manifest.hooks = [
      { on: 'win', script: 'won' },
      { on: 'lose', script: 'lost' },
    ];
    const won = vi.fn<ScriptFn>();
    const lost = vi.fn<ScriptFn>();
    const w = world(manifest, { won, lost });
    run(w, 1);
    moveTo(w, 100, 600); // Scene two: reach the flag.
    const state = moveTo(w, 500, 100);
    expect(state).toMatchObject({ status: 'won', loseReason: null, sceneId: 'two' });
    expect(won).toHaveBeenCalledOnce();
    expect(lost).not.toHaveBeenCalled();
    expect(run(w, 100).step).toBe(state.step);
  });

  it('wins by surviving or by score', () => {
    const survive = arenaManifest();
    survive.rules.win = { type: 'survive', seconds: 5 };
    survive.scenes = survive.scenes.slice(0, 1);
    const w = world(survive);
    expect(run(w, 299).status).toBe('playing');
    expect(run(w, 1).status).toBe('won');

    const score = arenaManifest();
    score.rules.win = { type: 'score', points: 10 };
    score.scenes = score.scenes.slice(0, 1);
    const s = world(score);
    run(s, 1);
    expect(moveTo(s, 100, 600).status).toBe('won');
  });

  it('loses when the time limit runs out', () => {
    const manifest = arenaManifest();
    manifest.rules.timeLimit = 10;
    expect(run(world(manifest), 599).status).toBe('playing');
    expect(run(world(manifest), 600)).toMatchObject({ status: 'lost', loseReason: 'time-up' });
  });
});

describe('hazards', () => {
  it('costs a life, then gives a moment of invulnerability', () => {
    const manifest = arenaManifest();
    manifest.hooks = [{ on: 'life-lost', script: 'ouch' }];
    const ouch = vi.fn<ScriptFn>();
    const w = world(manifest, { ouch });
    run(w, 1);
    let state = moveTo(w, 300, 100);
    expect(state).toMatchObject({ lives: 2, invulnerable: true });
    // Back on the spike at once: no harm until invulnerability ends.
    const steps = HIT_INVULNERABLE_SECONDS * 60;
    expect(moveTo(w, 300, 100).lives).toBe(2);
    state = run(w, steps - 3);
    expect(state.lives).toBe(2);
    // After it, the spike hurts again (the hero was put back on it).
    run(w, 2);
    state = moveTo(w, 300, 100);
    expect(state).toMatchObject({ lives: 1, invulnerable: true });
    expect(ouch).toHaveBeenCalledTimes(2);
  });

  it('pushes the hero off whatever hurt it, so it is hurt once, not again and again', () => {
    const w = world(arenaManifest());
    run(w, 1);
    moveTo(w, 300, 100);
    const spike = w.getState().entities.find((e) => e.entity === 'spike')!;
    // A few steps later the hero is clear of the spike, and stays unhurt after the safe time.
    run(w, 20);
    const hero = w.player!;
    const apart = Math.hypot(hero.x - spike.x, hero.y - spike.y);
    expect(apart).toBeGreaterThan((hero.width + spike.width) / 2);
    expect(run(w, HIT_INVULNERABLE_SECONDS * 60).lives).toBe(2);
  });

  it('loses the game when the last life is lost', () => {
    const manifest = arenaManifest();
    manifest.rules.lives = 1;
    manifest.hooks = [{ on: 'lose', script: 'lost' }];
    const lost = vi.fn<ScriptFn>();
    const w = world(manifest, { lost });
    run(w, 1);
    expect(moveTo(w, 300, 100)).toMatchObject({
      lives: 0,
      status: 'lost',
      loseReason: 'out-of-lives',
    });
    expect(lost).toHaveBeenCalledOnce();
  });

  it('can end the game at once', () => {
    const manifest = arenaManifest();
    manifest.entities.spike!.behaviors = [{ type: 'hazard', effect: 'lose-game' }];
    const w = world(manifest);
    run(w, 1);
    expect(moveTo(w, 300, 100)).toMatchObject({ lives: 3, status: 'lost', loseReason: 'hazard' });
  });

  it('does nothing to an invincible player', () => {
    const w = world();
    w.setCheat('invincible', true);
    run(w, 1);
    expect(run(w, 0).cheats.invincible).toBe(true);
    expect(moveTo(w, 300, 100)).toMatchObject({ lives: 3, status: 'playing', invulnerable: false });
  });
});

describe('collide hooks', () => {
  it('fire once when a pair starts touching, and again after they separate', () => {
    const manifest = arenaManifest();
    manifest.hooks = [{ on: 'collide', a: 'hero', b: 'flag', script: 'bump' }];
    const bump = vi.fn<ScriptFn>();
    const w = world(manifest, { bump });
    run(w, 1);
    moveTo(w, 500, 100);
    run(w, 10);
    expect(bump).toHaveBeenCalledTimes(1);
    moveTo(w, 700, 400);
    moveTo(w, 510, 100);
    expect(bump).toHaveBeenCalledTimes(2);
  });

  it('never fire for bodies that do not collide', () => {
    const manifest = arenaManifest();
    manifest.entities.flag!.body = 'none';
    manifest.hooks = [{ on: 'collide', a: 'hero', b: 'flag', script: 'bump' }];
    const bump = vi.fn<ScriptFn>();
    const w = world(manifest, { bump });
    moveTo(w, 500, 100);
    expect(bump).not.toHaveBeenCalled();
  });
});

describe('script context', () => {
  it('reads score, lives and status', () => {
    const manifest = arenaManifest();
    manifest.hooks = [{ on: 'life-lost', script: 'read' }];
    const seen: string[] = [];
    const w = world(manifest, {
      read: (ctx) => seen.push(`${ctx.score}/${String(ctx.lives)}/${ctx.status}`),
    });
    run(w, 1);
    moveTo(w, 300, 100);
    expect(seen).toEqual(['5/2/playing']);
  });

  it('reads a copy of the player', () => {
    const manifest = arenaManifest();
    manifest.hooks = [{ on: 'update', script: 'read' }];
    const seen: string[] = [];
    const w = world(manifest, {
      read: (ctx) => {
        const p = ctx.player!;
        seen.push(`${p.entity}@${p.x},${p.y}`);
        (p as { x: number }).x = 9999; // A copy: changing it does nothing.
      },
    });
    run(w, 2);
    expect(seen).toEqual(['hero@100,100', 'hero@100,100']);
  });
});
