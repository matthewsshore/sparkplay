import { describe, expect, it } from 'vitest';
import { InputMapper } from './mapper.js';

const actions = (m: InputMapper) => m.sample().actions;

describe('keyboard', () => {
  it('maps arrows, WASD, Space and Enter', () => {
    const m = new InputMapper();
    for (const code of ['ArrowLeft', 'KeyW', 'Space']) m.keyDown(code);
    expect(actions(m)).toEqual(['left', 'up', 'primary']);
    m.keyUp('ArrowLeft');
    m.keyUp('KeyW');
    m.keyUp('Space');
    m.keyDown('KeyD');
    m.keyDown('KeyS');
    m.keyDown('Enter');
    expect(actions(m)).toEqual(['right', 'down', 'primary']);
  });

  it('holds an action while its key is down', () => {
    const m = new InputMapper();
    m.keyDown('ArrowRight');
    expect(actions(m)).toEqual(['right']);
    expect(actions(m)).toEqual(['right']);
    m.keyUp('ArrowRight');
    expect(actions(m)).toEqual([]);
  });

  it('keeps a quick press (down and up between steps) for one step', () => {
    const m = new InputMapper();
    m.keyDown('Space');
    m.keyUp('Space');
    expect(actions(m)).toEqual(['primary']);
    expect(actions(m)).toEqual([]);
  });

  it('keeps an action while either of its keys is down', () => {
    const m = new InputMapper();
    m.keyDown('ArrowLeft');
    m.keyDown('KeyA');
    m.keyUp('ArrowLeft');
    expect(actions(m)).toEqual(['left']);
  });

  it('ignores unmapped keys and supports a custom key map', () => {
    const m = new InputMapper({ keyMap: { KeyJ: 'primary' } });
    m.keyDown('KeyQ');
    m.keyDown('Space');
    expect(actions(m)).toEqual([]);
    m.keyDown('KeyJ');
    expect(actions(m)).toEqual(['primary']);
    expect(m.handlesKey('KeyJ')).toBe(true);
    expect(m.handlesKey('toString')).toBe(false);
  });
});

describe('pointer', () => {
  it('holds primary and reports the position while touching', () => {
    const m = new InputMapper();
    m.pointerDown(1, 100.4, 200.6, 0);
    expect(m.sample()).toEqual({ actions: ['primary'], pointer: { x: 100, y: 201 } });
    m.pointerMove(1, 150, 250);
    expect(m.sample()).toEqual({ actions: ['primary'], pointer: { x: 150, y: 250 } });
  });

  it('keeps a quick tap for one step, with where it was released', () => {
    const m = new InputMapper();
    m.pointerDown(1, 10, 10, 0);
    m.pointerUp(1, 12, 11, 80);
    expect(m.sample()).toEqual({ actions: ['primary'], pointer: { x: 12, y: 11 } });
    expect(m.sample()).toEqual({ actions: [], pointer: null });
  });

  it('only follows the first finger', () => {
    const m = new InputMapper();
    m.pointerDown(1, 10, 10, 0);
    m.pointerDown(2, 500, 500, 0);
    m.pointerMove(2, 600, 600);
    expect(m.sample().pointer).toEqual({ x: 10, y: 10 });
    m.pointerUp(2, 600, 600, 50);
    expect(m.sample().actions).toEqual(['primary']);
  });

  it.each([
    [-100, 0, 'left'],
    [100, 10, 'right'],
    [5, -80, 'up'],
    [-10, 90, 'down'],
  ] as const)('turns a swipe of (%s, %s) into one step of %s', (dx, dy, direction) => {
    const m = new InputMapper();
    m.pointerDown(1, 300, 300, 1000);
    m.sample();
    m.pointerMove(1, 300 + dx, 300 + dy);
    m.pointerUp(1, 300 + dx, 300 + dy, 1200);
    expect(m.sample().actions).toEqual([direction]);
    expect(m.sample().actions).toEqual([]);
  });

  it('does not count short or slow drags as swipes', () => {
    const m = new InputMapper();
    m.pointerDown(1, 0, 0, 0);
    m.pointerUp(1, 20, 0, 100);
    expect(m.sample().actions).toEqual(['primary']);
    m.pointerDown(1, 0, 0, 0);
    m.sample();
    m.pointerUp(1, 300, 0, 2000);
    expect(m.sample().actions).toEqual([]);
  });

  it('cancels a touch without a swipe or position', () => {
    const m = new InputMapper();
    m.pointerDown(1, 0, 0, 0);
    m.sample();
    m.pointerCancel(1);
    expect(m.sample()).toEqual({ actions: [], pointer: null });
  });
});

describe('tilt and gamepad', () => {
  it('turns tilt past the dead zone into left/right', () => {
    const m = new InputMapper();
    m.tilt(5);
    expect(actions(m)).toEqual([]);
    m.tilt(-20);
    expect(actions(m)).toEqual(['left']);
    m.tilt(30);
    expect(actions(m)).toEqual(['right']);
    m.tilt(null);
    expect(actions(m)).toEqual([]);
  });

  it('maps gamepad A and d-pad buttons', () => {
    const m = new InputMapper();
    const buttons = Array<boolean>(17).fill(false);
    buttons[0] = true;
    buttons[14] = true;
    m.gamepads([{ buttons, axes: [0, 0] }]);
    expect(actions(m)).toEqual(['left', 'primary']);
  });

  it('maps the left stick with a dead zone', () => {
    const m = new InputMapper();
    m.gamepads([{ buttons: [], axes: [0.3, -0.9] }]);
    expect(actions(m)).toEqual(['up']);
    m.gamepads([{ buttons: [], axes: [0.8, 0.6] }]);
    expect(actions(m)).toEqual(['right', 'down']);
  });
});

it('releaseAll() drops everything held', () => {
  const m = new InputMapper();
  m.keyDown('ArrowLeft');
  m.pointerDown(1, 5, 5, 0);
  m.tilt(40);
  m.releaseAll();
  expect(m.sample()).toEqual({ actions: [], pointer: null });
});
