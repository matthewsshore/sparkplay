import { describe, expect, it, vi } from 'vitest';
import { attachDomInput, readGamepads, type InputCanvas } from './dom.js';
import { InputMapper } from './mapper.js';

/** A canvas drawn at 360 x 640 CSS pixels, 20 px from the page's top-left corner. */
function fakeCanvas(): InputCanvas & { captured: number[]; style: { touchAction: string } } {
  const target = new EventTarget() as InputCanvas & {
    captured: number[];
    style: { touchAction: string };
  };
  target.captured = [];
  target.style = { touchAction: '' };
  target.getBoundingClientRect = () => ({ left: 20, top: 20, width: 360, height: 640 });
  target.setPointerCapture = (id) => target.captured.push(id);
  return target;
}

function fire(target: EventTarget, type: string, props: Record<string, unknown> = {}): Event {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, props);
  target.dispatchEvent(event);
  return event;
}

function setup(tilt = false, requestTiltPermission?: () => Promise<unknown>) {
  const canvas = fakeCanvas();
  const win = new EventTarget();
  const mapper = new InputMapper();
  const detach = attachDomInput(canvas, win, mapper, {
    width: 720,
    height: 1280,
    tilt,
    ...(requestTiltPermission && { requestTiltPermission }),
  });
  return { canvas, win, mapper, detach };
}

describe('attachDomInput', () => {
  it('takes the keyboard on every touch or click (a game in a frame gets no keys otherwise)', () => {
    const canvas = fakeCanvas();
    let focused = 0;
    attachDomInput(canvas, new EventTarget(), new InputMapper(), {
      width: 720,
      height: 1280,
      tilt: false,
      focus: () => focused++,
    });
    fire(canvas, 'pointerdown', { pointerId: 1, clientX: 10, clientY: 10 });
    fire(canvas, 'pointerdown', { pointerId: 2, clientX: 20, clientY: 20 });
    expect(focused).toBe(2);
  });

  it('maps keys and stops arrow keys from scrolling the page', () => {
    const { win, mapper } = setup();
    const down = fire(win, 'keydown', { code: 'ArrowLeft' });
    expect(down.defaultPrevented).toBe(true);
    expect(mapper.sample().actions).toEqual(['left']);
    fire(win, 'keyup', { code: 'ArrowLeft' });
    expect(mapper.sample().actions).toEqual([]);
  });

  it('leaves unmapped keys and browser shortcuts alone', () => {
    const { win, mapper } = setup();
    expect(fire(win, 'keydown', { code: 'KeyQ' }).defaultPrevented).toBe(false);
    expect(fire(win, 'keydown', { code: 'KeyA', ctrlKey: true }).defaultPrevented).toBe(false);
    expect(mapper.sample().actions).toEqual([]);
  });

  it('maps pointers through a framed view (3D side-on games drawn closer)', () => {
    const canvas = fakeCanvas();
    const mapper = new InputMapper();
    attachDomInput(canvas, new EventTarget(), mapper, {
      width: 720,
      height: 1280,
      tilt: false,
      // A view drawn at half size around the middle: the world reads half the distance.
      mapPointer: (p) => ({ x: 360 + (p.x - 360) / 2, y: 640 + (p.y - 640) / 2 }),
    });
    // Client (380, 660) is the canvas's bottom-right corner: game pixels (720, 1280).
    fire(canvas, 'pointerdown', { pointerId: 1, clientX: 380, clientY: 660 });
    expect(mapper.sample().pointer).toEqual({ x: 540, y: 960 });
  });

  it('converts pointer positions to game pixels and captures the pointer', () => {
    const { canvas, mapper } = setup();
    expect(canvas.style.touchAction).toBe('none');
    const down = fire(canvas, 'pointerdown', { pointerId: 3, clientX: 200, clientY: 340 });
    expect(down.defaultPrevented).toBe(true);
    expect(canvas.captured).toEqual([3]);
    // (200 - 20) * 720 / 360 = 360, (340 - 20) * 1280 / 640 = 640
    expect(mapper.sample()).toEqual({ actions: ['primary'], pointer: { x: 360, y: 640 } });
    fire(canvas, 'pointermove', { pointerId: 3, clientX: 1000, clientY: 0 });
    expect(mapper.sample().pointer).toEqual({ x: 720, y: 0 }); // Clamped to the display.
    fire(canvas, 'pointerup', { pointerId: 3, clientX: 1000, clientY: 0 });
    expect(mapper.sample().actions).toEqual(['up']); // A fast, mostly upward drag is an up swipe.
    expect(mapper.sample()).toEqual({ actions: [], pointer: null });
  });

  it('releases everything when the window loses focus', () => {
    const { win, mapper } = setup();
    fire(win, 'keydown', { code: 'ArrowUp' });
    mapper.sample();
    fire(win, 'blur');
    expect(mapper.sample().actions).toEqual([]);
  });

  it('ignores tilt unless the game uses it', () => {
    const { win, mapper } = setup(false);
    fire(win, 'deviceorientation', { gamma: 40 });
    expect(mapper.sample().actions).toEqual([]);
  });

  it('uses tilt and asks for permission once, on the first touch', () => {
    const request = vi.fn(() => Promise.resolve('granted'));
    const { canvas, win, mapper } = setup(true, request);
    fire(win, 'deviceorientation', { gamma: -40 });
    expect(mapper.sample().actions).toEqual(['left']);
    fire(canvas, 'pointerdown', { pointerId: 1, clientX: 30, clientY: 30 });
    fire(canvas, 'pointerup', { pointerId: 1, clientX: 30, clientY: 30 });
    fire(canvas, 'pointerdown', { pointerId: 1, clientX: 30, clientY: 30 });
    expect(request).toHaveBeenCalledOnce();
  });

  it('stops listening when detached', () => {
    const { win, mapper, detach } = setup();
    detach();
    fire(win, 'keydown', { code: 'ArrowLeft' });
    expect(mapper.sample().actions).toEqual([]);
  });
});

describe('readGamepads', () => {
  it('reads connected pads and skips empty slots', () => {
    const pad = {
      connected: true,
      buttons: [{ pressed: true }, { pressed: false }],
      axes: [0.5, -1],
    };
    expect(readGamepads({ getGamepads: () => [null, pad, { ...pad, connected: false }] })).toEqual([
      { buttons: [true, false], axes: [0.5, -1] },
    ]);
  });

  it('copes with a missing or blocked Gamepad API', () => {
    expect(readGamepads({})).toEqual([]);
    expect(
      readGamepads({
        getGamepads: () => {
          throw new Error('blocked');
        },
      }),
    ).toEqual([]);
  });
});
