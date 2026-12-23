import { describe, expect, it, vi } from 'vitest';
import { InputMapper } from '../input/mapper.js';
import { FixedStepLoop } from '../runtime/loop.js';
import { minimalManifest } from '../runtime/test-manifests.js';
import { replay, type ScriptFn } from '../runtime/world.js';
import { GameSession } from '../session.js';
import {
  createTestApi,
  installTestApi,
  MAX_STEPS_PER_CALL,
  TEST_API_VERSION,
  type ScreenshotOptions,
} from './test-api.js';
import { TestInput } from './test-input.js';

/** Wires a world, loop and test API the same way createGame does in a test build. */
function setup(scripts: Record<string, ScriptFn> = {}) {
  const manifest = minimalManifest();
  manifest.hooks = Object.keys(scripts).map((script) => ({ on: 'update' as const, script }));
  const session = new GameSession(manifest, scripts, 42);
  const device = new InputMapper();
  const testInput = new TestInput();
  const runStep = () => {
    const sample = testInput.merge(device.sample());
    session.world.setInput(sample.actions, sample.pointer);
    session.world.step();
  };
  const loop = new FixedStepLoop(runStep);
  const screenshot = vi.fn<(options?: ScreenshotOptions) => Promise<string>>(() =>
    Promise.resolve('data:image/png;base64,AAAA'),
  );
  const api = createTestApi({ session, loop, testInput, runStep, screenshot });
  return { api, session, device, loop, manifest, scripts, screenshot };
}

describe('window.__spark', () => {
  it('says where things are on the screen: by the camera in 2D, as the view says in 3D', () => {
    const { api, session, loop } = setup();
    const { camera } = api.getState();
    const hero = api.getState().player!;
    const { id, entity, x, y, width, height } = hero;
    expect(api.onScreen()).toContainEqual({
      id,
      entity,
      x: x - camera.x,
      y: y - camera.y,
      width,
      height,
    });
    const drawn = [{ id, entity, x: 1, y: 2, width: 3, height: 4 }];
    const in3d = createTestApi({
      session,
      loop,
      testInput: new TestInput(),
      runStep: () => {},
      screenshot: () => Promise.resolve(''),
      onScreen: () => drawn,
    });
    expect(in3d.onScreen()).toEqual(drawn);
  });

  it('reports version, seed and state', () => {
    const { api } = setup();
    expect(api.version).toBe(TEST_API_VERSION);
    expect(api.seed).toBe(42);
    const state = api.getState();
    expect(state).toMatchObject({
      step: 0,
      sceneId: 'field',
      timeScale: 1,
      cheats: { invincible: false },
    });
    expect(state.player).toMatchObject({ entity: 'hero', x: 360, y: 640 });
  });

  it('steps the game synchronously', () => {
    const { api } = setup();
    expect(api.step(120)).toMatchObject({ step: 120, time: 2 });
    expect(api.step()).toMatchObject({ step: 121 });
    expect(() => api.step(-1)).toThrow(/__spark\.step: count must be a whole number/);
    expect(() => api.step(MAX_STEPS_PER_CALL + 1)).toThrow(/__spark\.step/);
  });

  it('holds sent input until changed, merged with real input', () => {
    const { api, device } = setup();
    api.sendInput({ actions: ['left'], pointer: { x: 5, y: 6 } });
    expect(api.step(2)).toMatchObject({ actions: ['left'], pointer: { x: 5, y: 6 } });
    device.keyDown('ArrowUp');
    expect(api.step().actions).toEqual(['left', 'up']);
    device.keyUp('ArrowUp');
    api.sendInput({});
    expect(api.step()).toMatchObject({ actions: [], pointer: null });
  });

  it('taps for exactly one step', () => {
    const { api } = setup();
    api.tap(100, 200);
    expect(api.step()).toMatchObject({ actions: ['primary'], pointer: { x: 100, y: 200 } });
    expect(api.step()).toMatchObject({ actions: [], pointer: null });
  });

  it('rejects bad input with readable errors', () => {
    const { api } = setup();
    expect(() => api.sendInput(null as never)).toThrow(/__spark\.sendInput: pass an object/);
    expect(() => api.sendInput({ actions: 'left' as never })).toThrow(/actions must be a list/);
    expect(() => api.sendInput({ pointer: { x: 1, y: Number.NaN } })).toThrow(/pointer: x and y/);
    expect(() => api.tap(1, Infinity)).toThrow(/__spark\.tap/);
  });

  it('sets the time scale used by the game loop', () => {
    const { api, loop } = setup();
    api.setTimeScale(10);
    expect(loop.advance(101)).toBe(60);
    expect(api.getState().timeScale).toBe(10);
    api.setTimeScale(0);
    expect(loop.advance(1000)).toBe(0);
    expect(() => api.setTimeScale(11)).toThrow(/__spark\.setTimeScale: scale must be/);
  });

  it('turns cheats on from the next step', () => {
    const { api } = setup();
    api.setCheat('invincible', true);
    expect(api.getState().cheats.invincible).toBe(false);
    expect(api.step().cheats.invincible).toBe(true);
    expect(() => api.setCheat('flying' as never, true)).toThrow(
      /unknown cheat "flying"\. Cheats: invincible/,
    );
  });

  it('teleports the player on the next step', () => {
    const { api } = setup();
    api.teleport(50, 60);
    expect(api.step().player).toMatchObject({ x: 50, y: 60 });
    expect(() => api.teleport(Number.NaN, 0)).toThrow(/__spark\.teleport: x and y must be numbers/);
  });

  it('records test input, cheats and teleports so the run replays exactly', () => {
    const { api, manifest, scripts } = setup();
    api.sendInput({ actions: ['right'] });
    api.step(10);
    api.setCheat('invincible', true);
    api.teleport(10, 20);
    api.tap(30, 40);
    api.step(5);
    api.sendInput({});
    api.step(5);
    const log = api.getInputLog();
    expect(log).toEqual([
      { step: 1, actions: ['right'] },
      {
        step: 11,
        actions: ['primary', 'right'],
        pointer: { x: 30, y: 40 },
        cheats: { invincible: true },
        teleport: { x: 10, y: 20 },
      },
      { step: 12, actions: ['right'] },
      { step: 16, actions: [] },
    ]);
    const replayed = replay(manifest, { seed: 42, scripts }, log, 20).getState();
    const original: Partial<ReturnType<typeof api.getState>> = api.getState();
    delete original.timeScale;
    delete original.player;
    expect(replayed).toEqual(original);
  });

  it('takes screenshots', async () => {
    await expect(setup().api.screenshot()).resolves.toMatch(/^data:image\/png/);
  });

  it("takes screenshots drawn the way a kid's device draws them (the looks judge's)", async () => {
    const { api, screenshot } = setup();
    await api.screenshot({ full: true });
    expect(screenshot).toHaveBeenLastCalledWith({ full: true });
  });

  it('restarts with the same seed, or a new one', () => {
    const { api, session } = setup();
    api.step(100);
    api.setCheat('invincible', true);
    api.step();
    const restarted = api.restart();
    expect(restarted).toMatchObject({ step: 0, seed: 42, cheats: { invincible: false } });
    expect(api.getInputLog()).toEqual([]);
    expect(session.generation).toBe(1);
    expect(api.restart(7)).toMatchObject({ seed: 7, step: 0 });
    expect(api.seed).toBe(7);
    expect(() => api.restart(-1)).toThrow(/__spark\.restart: "seed" must be a whole number/);
  });

  it('is frozen', () => {
    const { api } = setup();
    expect(Object.isFrozen(api)).toBe(true);
  });

  it("reports the view's animations, none before a 3D view draws", () => {
    const { api, session, loop } = setup();
    expect(api.animations()).toEqual([]);
    const playing = [{ id: 1, entity: 'hero', clip: 'walk' }];
    const withView = createTestApi({
      session,
      loop,
      testInput: new TestInput(),
      runStep: () => session.world.step(),
      screenshot: () => Promise.resolve(''),
      animations: () => playing,
    });
    expect(withView.animations()).toEqual(playing);
  });
});

describe('installTestApi', () => {
  it('adds and removes window.__spark', () => {
    const win: { __spark?: unknown } = {};
    const remove = installTestApi(win, setup().api);
    expect(win.__spark).toBeDefined();
    remove();
    expect('__spark' in win).toBe(false);
  });
});
