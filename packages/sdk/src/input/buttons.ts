/**
 * On-screen buttons for games whose manifest `controls` is `buttons`, shown on touch screens.
 * The layout depends on how the player moves. Pure, so it is unit-tested.
 */
import type { MovementStyle } from '@sparkplay/spec';
import type { InputAction } from './mapper.js';

export interface ScreenButton {
  action: InputAction;
  /** Center and radius in screen (game) pixels. */
  x: number;
  y: number;
  radius: number;
}

export const BUTTON_RADIUS = 72;

/** Where the buttons go for this movement style on a `width` x `height` screen. */
export function buttonLayout(
  movement: MovementStyle | undefined,
  width: number,
  height: number,
): ScreenButton[] {
  const r = BUTTON_RADIUS;
  const bottom = height - r - 40;
  if (movement === 'top-down' || movement === 'tap-to-move') {
    // A 4-way pad on the left.
    const cx = 40 + r * 2.2;
    return [
      { action: 'up', x: cx, y: bottom - r * 1.6, radius: r },
      { action: 'left', x: cx - r * 1.6, y: bottom, radius: r },
      { action: 'right', x: cx + r * 1.6, y: bottom, radius: r },
      { action: 'down', x: cx, y: bottom + r * 0.2, radius: r * 0.8 },
    ];
  }
  // Platformer, auto-runner and flying: left/right on the left, a big action button on the right.
  const buttons: ScreenButton[] = [
    { action: 'primary', x: width - 40 - r * 1.2, y: bottom, radius: r * 1.2 },
  ];
  if (movement !== 'auto-runner') {
    buttons.push(
      { action: 'left', x: 40 + r, y: bottom, radius: r },
      { action: 'right', x: 40 + r * 3.3, y: bottom, radius: r },
    );
  }
  return buttons;
}

/** The button under a screen point, if any. */
export function buttonAt(
  buttons: readonly ScreenButton[],
  x: number,
  y: number,
): ScreenButton | undefined {
  return buttons.find((b) => Math.hypot(b.x - x, b.y - y) <= b.radius);
}
