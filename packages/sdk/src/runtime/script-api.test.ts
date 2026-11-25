import { describe, expect, it } from 'vitest';
import type { GameManifest } from '@sparkplay/spec';
import { loadManifest } from './manifest.js';
import { arenaManifest } from './test-manifests.js';
import { World, type HookEvent, type ScriptFn } from './world.js';

function arena(hooks: GameManifest['hooks'], scripts: Record<string, ScriptFn>) {
  const m = arenaManifest();
  m.hooks = hooks;
  return new World(loadManifest(m), { seed: 1, scripts });
}
const run = (w: World, steps: number) => {
  for (let i = 0; i < steps; i++) w.step();
  return w.getState();
};

describe('hook events', () => {
  it('collect and collide hooks say which entities they were about', () => {
    const seen: (HookEvent | null)[] = [];
    const w = arena(
      [
        { on: 'collect', entity: 'star', script: 'got' },
        { on: 'collide', a: 'hero', b: 'flag', script: 'bump' },
        { on: 'update', script: 'tick' },
      ],
      {
        got: (ctx) => seen.push(ctx.event),
        bump: (ctx) => seen.push(ctx.event),
        tick: (ctx) => {
          if (ctx.event !== null) throw new Error('update hooks have no event');
        },
      },
    );
    run(w, 1);
    w.teleportPlayer(500, 100);
    run(w, 1);
    expect(seen[0]?.entity).toMatchObject({ entity: 'star', x: 100, y: 100 });
    expect(seen[1]?.a?.entity).toBe('hero');
    expect(seen[1]?.b?.entity).toBe('flag');
  });
});

describe('reading and changing the game', () => {
  it('reads entities, moves them, and changes score and lives', () => {
    const w = arena([{ on: 'start', script: 'setup' }], {
      setup: (ctx) => {
        const stars = ctx.entities('star');
        expect(stars).toHaveLength(2);
        expect(ctx.entity(stars[0]!.id)).toMatchObject({ entity: 'star' });
        expect(ctx.entity(9999)).toBeNull();
        ctx.setPosition(stars[1]!.id, 700, 700);
        ctx.addScore(7);
        ctx.addScore(-100);
        ctx.addScore(4);
        ctx.addLives(2);
      },
    });
    const state = w.getState();
    expect(state).toMatchObject({ score: 4, lives: 5 });
    expect(state.entities.find((e) => e.entity === 'star' && e.x === 700)).toBeTruthy();
  });

  it('can win or lose the game directly', () => {
    const won = arena([{ on: 'update', script: 'w' }], { w: (ctx) => ctx.win() });
    expect(run(won, 1).status).toBe('won');
    const lost = arena([{ on: 'update', script: 'l' }], { l: (ctx) => ctx.lose() });
    expect(run(lost, 1)).toMatchObject({ status: 'lost', loseReason: 'script' });
    const drained = arena([{ on: 'update', script: 'd' }], { d: (ctx) => ctx.addLives(-3) });
    expect(run(drained, 1)).toMatchObject({ status: 'lost', loseReason: 'out-of-lives', lives: 0 });
  });

  it('rejects bad values', () => {
    const bad = (fn: ScriptFn) => () => arena([{ on: 'start', script: 'x' }], { x: fn });
    expect(bad((c) => c.addScore(1.5))).toThrow(/addScore: points must be a whole number/);
    expect(bad((c) => void c.setPosition(1, Number.NaN, 0))).toThrow(/setPosition: x and y/);
  });
});

describe('script state', () => {
  it('starts empty each run and shows in the state', () => {
    const scripts = {
      count: (ctx: Parameters<ScriptFn>[0]) => {
        ctx.state.n = Number(ctx.state.n ?? 0) + 1;
      },
    };
    const w = arena([{ on: 'update', script: 'count' }], scripts);
    expect(run(w, 5).scriptState).toEqual({ n: 5 });
    const again = arena([{ on: 'update', script: 'count' }], scripts);
    expect(run(again, 2).scriptState).toEqual({ n: 2 });
  });
});

describe('the level size', () => {
  it('scripts read the scene and its play area rather than numbers', () => {
    const seen: { scene: unknown; area: unknown }[] = [];
    const read: ScriptFn = (ctx) => seen.push({ scene: ctx.scene, area: ctx.area });
    const plain = arena([{ on: 'start', script: 'read' }], { read });
    const size = plain.sceneSize;
    expect(seen[0]).toEqual({ scene: size, area: { x: 0, y: 0, ...size } });

    // On shaped ground, the area is the land the builder laid the level out on.
    const m = arenaManifest();
    m.hooks = [{ on: 'start', script: 'read' }];
    const scene = m.scenes[0]!;
    scene.size = { width: 400_000, height: 400_000 };
    const area = { x: 198_400, y: 198_400, width: 3200, height: 3200 };
    scene.ground = {
      slot: 'ground',
      heights: { columns: 2, rows: 2, data: [0, 0, 0, 0] },
      area,
      endless: { seed: 1, scatter: [] },
    };
    seen.length = 0;
    new World(m, { seed: 1, scripts: { read } });
    expect(seen[0]).toEqual({ scene: { width: 400_000, height: 400_000 }, area });
  });
});
