/**
 * Turns raw device input (keys, pointer, tilt, gamepads) into the SDK's standard actions,
 * sampled once per game step. No DOM in here, so it is fully unit-testable; see `dom.ts` for
 * the browser wiring.
 *
 * Real-time event timestamps are only used to recognise gestures (swipes). What the game
 * sees is the per-step sample, which the world records in its input log for replays.
 */

/** The standard input actions every game understands. */
export const INPUT_ACTIONS = ['left', 'right', 'up', 'down', 'primary'] as const;
export type InputAction = (typeof INPUT_ACTIONS)[number];

/** Input for one game step. */
export interface InputSample {
  /** Held actions, in {@link INPUT_ACTIONS} order. */
  actions: InputAction[];
  /** Pointer position in screen pixels (whole numbers), or null when nothing is touching. */
  pointer: { x: number; y: number } | null;
}

/** A gamepad's state, as read from the browser's Gamepad API (standard mapping). */
export interface GamepadSnapshot {
  buttons: readonly boolean[];
  axes: readonly number[];
}

/** Default keyboard layout: arrows and WASD to move, Space or Enter for `primary`. */
export const DEFAULT_KEY_MAP: Readonly<Record<string, InputAction>> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'primary',
  Enter: 'primary',
};

/** Standard-mapping gamepad buttons: A/cross for `primary`, d-pad to move. */
const GAMEPAD_BUTTONS: readonly [number, InputAction][] = [
  [0, 'primary'],
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
];

export interface InputMapperOptions {
  /** Key code (`KeyboardEvent.code`) to action. Defaults to {@link DEFAULT_KEY_MAP}. */
  keyMap?: Readonly<Record<string, InputAction>>;
  /** Shortest swipe, in screen pixels. Default 40. */
  swipeMinDistance?: number;
  /** Longest swipe, in ms from touch to release. Default 600. */
  swipeMaxMs?: number;
  /** Degrees of left/right tilt before it counts as `left`/`right`. Default 12. */
  tiltDeadZone?: number;
  /** How far a gamepad stick must move (0 to 1) before it counts. Default 0.5. */
  stickDeadZone?: number;
}

interface ActivePointer {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  startMs: number;
}

export class InputMapper {
  private readonly keyMap: Readonly<Record<string, InputAction>>;
  private readonly swipeMinDistance: number;
  private readonly swipeMaxMs: number;
  private readonly tiltDeadZone: number;
  private readonly stickDeadZone: number;

  private readonly keysDown = new Set<string>();
  /** On-screen buttons held, by touch id. */
  private readonly buttons = new Map<number, InputAction>();
  /** Actions pressed since the last sample. Each shows up in at least one sample. */
  private pulses = new Set<InputAction>();
  private active: ActivePointer | null = null;
  /** Where the pointer was released since the last sample (so a quick tap has a position). */
  private releasedAt: { x: number; y: number } | null = null;
  private tiltGamma: number | null = null;
  private pads: readonly GamepadSnapshot[] = [];

  constructor(options: InputMapperOptions = {}) {
    this.keyMap = options.keyMap ?? DEFAULT_KEY_MAP;
    this.swipeMinDistance = options.swipeMinDistance ?? 40;
    this.swipeMaxMs = options.swipeMaxMs ?? 600;
    this.tiltDeadZone = options.tiltDeadZone ?? 12;
    this.stickDeadZone = options.stickDeadZone ?? 0.5;
  }

  /** True if `code` is mapped to an action (the DOM layer stops the page scrolling for it). */
  handlesKey(code: string): boolean {
    return Object.hasOwn(this.keyMap, code);
  }

  keyDown(code: string): void {
    const action = this.actionForKey(code);
    if (!action) return;
    if (!this.keysDown.has(code)) this.pulses.add(action);
    this.keysDown.add(code);
  }

  keyUp(code: string): void {
    this.keysDown.delete(code);
  }

  /** An on-screen button (touch `id`) is held: its action is held until `buttonUp`. */
  buttonDown(id: number, action: InputAction): void {
    if (!this.buttons.has(id)) this.pulses.add(action);
    this.buttons.set(id, action);
  }

  buttonUp(id: number): void {
    this.buttons.delete(id);
  }

  /** A finger or mouse button went down at (`x`, `y`) screen pixels. Only the first counts. */
  pointerDown(id: number, x: number, y: number, timeMs: number): void {
    if (this.active) return;
    this.active = { id, x, y, startX: x, startY: y, startMs: timeMs };
    this.releasedAt = null;
    this.pulses.add('primary');
  }

  pointerMove(id: number, x: number, y: number): void {
    if (this.active?.id !== id) return;
    this.active.x = x;
    this.active.y = y;
  }

  pointerUp(id: number, x: number, y: number, timeMs: number): void {
    const p = this.active;
    if (p?.id !== id) return;
    this.active = null;
    this.releasedAt = { x, y };
    const dx = x - p.startX;
    const dy = y - p.startY;
    if (Math.hypot(dx, dy) >= this.swipeMinDistance && timeMs - p.startMs <= this.swipeMaxMs) {
      if (Math.abs(dx) >= Math.abs(dy)) this.pulses.add(dx < 0 ? 'left' : 'right');
      else this.pulses.add(dy < 0 ? 'up' : 'down');
    }
  }

  /** The touch was interrupted (e.g. by the system): no swipe, no position. */
  pointerCancel(id: number): void {
    if (this.active?.id === id) this.active = null;
  }

  /** Left/right tilt in degrees (`DeviceOrientationEvent.gamma`), or null if unknown. */
  tilt(gamma: number | null): void {
    this.tiltGamma = gamma !== null && Number.isFinite(gamma) ? gamma : null;
  }

  /** The latest state of every connected gamepad (polled once per frame). */
  gamepads(pads: readonly GamepadSnapshot[]): void {
    this.pads = pads;
  }

  /** Releases everything, e.g. when the page loses focus and key-ups would be missed. */
  releaseAll(): void {
    this.keysDown.clear();
    this.buttons.clear();
    this.pulses.clear();
    this.active = null;
    this.releasedAt = null;
    this.tiltGamma = null;
    this.pads = [];
  }

  /** The input for the next game step. Call exactly once per step. */
  sample(): InputSample {
    const held = new Set<InputAction>(this.pulses);
    for (const code of this.keysDown) {
      const action = this.actionForKey(code);
      if (action) held.add(action);
    }
    if (this.active) held.add('primary');
    for (const action of this.buttons.values()) held.add(action);
    if (this.tiltGamma !== null) {
      if (this.tiltGamma <= -this.tiltDeadZone) held.add('left');
      if (this.tiltGamma >= this.tiltDeadZone) held.add('right');
    }
    for (const pad of this.pads) {
      for (const [index, action] of GAMEPAD_BUTTONS) if (pad.buttons[index]) held.add(action);
      const [x = 0, y = 0] = pad.axes;
      if (x <= -this.stickDeadZone) held.add('left');
      if (x >= this.stickDeadZone) held.add('right');
      if (y <= -this.stickDeadZone) held.add('up');
      if (y >= this.stickDeadZone) held.add('down');
    }

    const at = this.active ?? this.releasedAt;
    const pointer = at ? { x: Math.round(at.x), y: Math.round(at.y) } : null;
    this.pulses = new Set();
    this.releasedAt = null;
    return { actions: INPUT_ACTIONS.filter((a) => held.has(a)), pointer };
  }

  private actionForKey(code: string): InputAction | undefined {
    return Object.hasOwn(this.keyMap, code) ? this.keyMap[code] : undefined;
  }
}
