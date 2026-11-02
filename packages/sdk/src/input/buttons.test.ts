import { describe, expect, it } from 'vitest';
import { buttonAt, buttonLayout } from './buttons.js';
import { attachDomInput, type InputCanvas } from './dom.js';
import { InputMapper } from './mapper.js';

describe('buttonLayout', () => {
  it('gives platformers left, right and a big action button, inside the screen', () => {
    const buttons = buttonLayout('platformer', 720, 1280);
    expect(buttons.map((b) => b.action).sort()).toEqual(['left', 'primary', 'right']);
    for (const b of buttons) {
      expect(b.x - b.radius).toBeGreaterThanOrEqual(0);
      expect(b.x + b.radius).toBeLessThanOrEqual(720);
      expect(b.y + b.radius).toBeLessThanOrEqual(1280);
    }
  });

  it('gives top-down games a 4-way pad and runners just the action button', () => {
    expect(
      buttonLayout('top-down', 720, 1280)
        .map((b) => b.action)
        .sort(),
    ).toEqual(['down', 'left', 'right', 'up']);
    expect(buttonLayout('auto-runner', 720, 1280).map((b) => b.action)).toEqual(['primary']);
  });

  it('finds the button under a point', () => {
    const buttons = buttonLayout('platformer', 720, 1280);
    const left = buttons.find((b) => b.action === 'left')!;
    expect(buttonAt(buttons, left.x + 10, left.y)).toBe(left);
    expect(buttonAt(buttons, 360, 200)).toBeUndefined();
  });
});

describe('on-screen buttons in the DOM layer', () => {
  function setup() {
    const canvas = new EventTarget() as InputCanvas;
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 720, height: 1280 });
    const mapper = new InputMapper();
    const buttons = buttonLayout('platformer', 720, 1280);
    attachDomInput(canvas, new EventTarget(), mapper, {
      width: 720,
      height: 1280,
      tilt: false,
      buttons,
    });
    const fire = (type: string, id: number, x: number, y: number) =>
      canvas.dispatchEvent(
        Object.assign(new Event(type, { cancelable: true }), {
          pointerId: id,
          clientX: x,
          clientY: y,
        }),
      );
    return { mapper, buttons, fire };
  }

  it('holds the button action, supports two fingers, and never points', () => {
    const { mapper, buttons, fire } = setup();
    const right = buttons.find((b) => b.action === 'right')!;
    const jump = buttons.find((b) => b.action === 'primary')!;
    fire('pointerdown', 1, right.x, right.y);
    expect(mapper.sample()).toEqual({ actions: ['right'], pointer: null });
    fire('pointerdown', 2, jump.x, jump.y);
    expect(mapper.sample()).toEqual({ actions: ['right', 'primary'], pointer: null });
    fire('pointerup', 2, jump.x, jump.y);
    fire('pointerup', 1, right.x, right.y);
    expect(mapper.sample()).toEqual({ actions: [], pointer: null });
  });

  it('a quick tap on a button still counts for one step', () => {
    const { mapper, buttons, fire } = setup();
    const jump = buttons.find((b) => b.action === 'primary')!;
    fire('pointerdown', 1, jump.x, jump.y);
    fire('pointerup', 1, jump.x, jump.y);
    expect(mapper.sample().actions).toEqual(['primary']);
    expect(mapper.sample().actions).toEqual([]);
  });

  it('touches away from the buttons point as usual', () => {
    const { mapper, fire } = setup();
    fire('pointerdown', 1, 360, 300);
    expect(mapper.sample()).toEqual({ actions: ['primary'], pointer: { x: 360, y: 300 } });
  });
});
