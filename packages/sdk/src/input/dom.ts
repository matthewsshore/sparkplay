/**
 * Browser wiring for the input layer: listens to keyboard, pointer (touch and mouse) and tilt
 * events and polls gamepads, feeding an {@link InputMapper}. Typed against small interfaces
 * so tests can use plain `EventTarget`s.
 */
import { buttonAt, type ScreenButton } from './buttons.js';
import type { GamepadSnapshot, InputMapper } from './mapper.js';

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The canvas the game draws into (only what the input layer uses). */
export interface InputCanvas extends EventTarget {
  getBoundingClientRect(): Rect;
  setPointerCapture?(pointerId: number): void;
  style?: { touchAction: string };
}

export interface DomInputOptions {
  /** On-screen buttons (screen pixels). Touches on them hold their action instead of pointing. */
  buttons?: readonly ScreenButton[];
  /** Game display size; pointer positions are converted to these screen pixels. */
  width: number;
  height: number;
  /** Listen to device tilt (only for games whose manifest `controls` is `"tilt"`). */
  tilt: boolean;
  /**
   * Asks for motion permission (iOS needs it, from a user gesture). Called once, on the
   * first touch, when `tilt` is on.
   */
  requestTiltPermission?: () => Promise<unknown>;
  /**
   * Maps a pointer (screen pixels) to the point the world should read, for views drawn closer
   * than the world's view (3D side-on framing). Buttons are hit-tested before it.
   */
  mapPointer?: (p: { x: number; y: number }) => { x: number; y: number };
  /**
   * Gives the game the keyboard. Called on every touch or click: the pointer's default action is
   * stopped (no page scroll or zoom), which also stops the browser moving the keyboard to a game
   * inside a frame (the app's game page), so the keys would never arrive.
   */
  focus?: () => void;
}

type AnyEvent = Event & Record<string, unknown>;

const num = (value: unknown): number => (typeof value === 'number' ? value : 0);

/**
 * Starts listening. `win` receives keyboard, blur and tilt events; `canvas` receives pointer
 * events. Returns a function that stops listening.
 */
export function attachDomInput(
  canvas: InputCanvas,
  win: EventTarget,
  mapper: InputMapper,
  options: DomInputOptions,
): () => void {
  const listeners: [EventTarget, string, (e: AnyEvent) => void][] = [];
  const on = (target: EventTarget, type: string, fn: (e: AnyEvent) => void) => {
    listeners.push([target, type, fn]);
    target.addEventListener(type, fn as EventListener, { passive: false });
  };

  if (canvas.style) canvas.style.touchAction = 'none'; // No page scroll or zoom on the game.

  /** Client coordinates to game screen pixels, clamped to the display. */
  const toScreen = (e: AnyEvent): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    const x = ((num(e.clientX) - rect.left) * options.width) / (rect.width || 1);
    const y = ((num(e.clientY) - rect.top) * options.height) / (rect.height || 1);
    return {
      x: Math.min(options.width, Math.max(0, x)),
      y: Math.min(options.height, Math.max(0, y)),
    };
  };

  const world = (p: { x: number; y: number }) => options.mapPointer?.(p) ?? p;

  on(win, 'keydown', (e) => {
    const code = String(e.code);
    // Leave browser shortcuts (Ctrl+R, Cmd+W, ...) alone.
    if (e.ctrlKey === true || e.metaKey === true || e.altKey === true) return;
    if (!mapper.handlesKey(code)) return;
    e.preventDefault(); // Arrow keys and Space would scroll the page.
    mapper.keyDown(code);
  });
  on(win, 'keyup', (e) => mapper.keyUp(String(e.code)));
  on(win, 'blur', () => mapper.releaseAll());

  let askedTilt = false;
  const buttonTouches = new Set<number>();
  on(canvas, 'pointerdown', (e) => {
    e.preventDefault();
    options.focus?.();
    if (options.tilt && options.requestTiltPermission && !askedTilt) {
      askedTilt = true;
      options.requestTiltPermission().catch(() => {
        // Denied or unsupported: the game still works with keys and touch.
      });
    }
    const id = num(e.pointerId);
    canvas.setPointerCapture?.(id);
    const { x, y } = toScreen(e);
    const button = options.buttons && buttonAt(options.buttons, x, y);
    if (button) {
      buttonTouches.add(id);
      mapper.buttonDown(id, button.action);
      return;
    }
    const at = world({ x, y });
    mapper.pointerDown(id, at.x, at.y, e.timeStamp);
  });
  on(canvas, 'pointermove', (e) => {
    if (buttonTouches.has(num(e.pointerId))) return;
    const at = world(toScreen(e));
    mapper.pointerMove(num(e.pointerId), at.x, at.y);
  });
  on(canvas, 'pointerup', (e) => {
    const id = num(e.pointerId);
    if (buttonTouches.delete(id)) {
      mapper.buttonUp(id);
      return;
    }
    const at = world(toScreen(e));
    mapper.pointerUp(id, at.x, at.y, e.timeStamp);
  });
  on(canvas, 'pointercancel', (e) => {
    const id = num(e.pointerId);
    if (buttonTouches.delete(id)) mapper.buttonUp(id);
    else mapper.pointerCancel(id);
  });

  if (options.tilt) {
    on(win, 'deviceorientation', (e) => {
      mapper.tilt(typeof e.gamma === 'number' ? e.gamma : null);
    });
  }

  return () => {
    for (const [target, type, fn] of listeners) {
      target.removeEventListener(type, fn as EventListener);
    }
    mapper.releaseAll();
  };
}

interface GamepadLike {
  connected: boolean;
  buttons: readonly { pressed: boolean }[];
  axes: readonly number[];
}

/** Reads every connected gamepad (call once per frame). Safe where the API is missing. */
export function readGamepads(nav: {
  getGamepads?: () => readonly (GamepadLike | null)[];
}): GamepadSnapshot[] {
  let pads: readonly (GamepadLike | null)[];
  try {
    pads = nav.getGamepads?.() ?? [];
  } catch {
    return []; // Blocked by permissions policy.
  }
  return pads
    .filter((p): p is GamepadLike => p !== null && p.connected)
    .map((p) => ({ buttons: p.buttons.map((b) => b.pressed), axes: [...p.axes] }));
}
