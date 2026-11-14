/**
 * The "which keys do I press?" hint for players on a computer: shown at the bottom of the game
 * when it starts (touch screens get on-screen buttons instead), and gone after a few seconds or
 * the first key press. Output only; never affects the game.
 */
import type { ControlScheme, MovementStyle } from '@sparkplay/spec';

/** One hint: keycaps and what they do, e.g. `[['←', '→'], 'move']`. */
export type KeyHint = readonly (readonly [keys: readonly string[], does: string])[];

/** What to show for a game's movement and controls, or null when there's nothing to press. */
export function keyHint(
  movement: MovementStyle | undefined,
  controls: ControlScheme | undefined,
): KeyHint | null {
  switch (movement) {
    case 'platformer':
      return [
        [['←', '→'], 'move'],
        [['Space'], 'jump'],
      ];
    case 'auto-runner':
      return [[['Space'], 'jump']];
    case 'flying':
      return [[['Space'], 'flap']];
    case 'top-down':
      return [[['←', '↑', '↓', '→'], 'move']];
    case 'tap-to-move':
      return [[['Click'], 'where to go']];
    default:
      // No movement of its own (a tapping game): clicks do the work.
      return controls === 'tap' ? [[['Click'], 'to play']] : null;
  }
}

/** How long the hint stays before it fades (seconds). */
export const KEY_HINT_SECONDS = 8;

const STYLE = `
.spark-keyhint{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10;
display:flex;gap:16px;align-items:center;padding:10px 16px;border-radius:999px;
background:rgba(14,16,36,.82);color:#fff;font:600 15px/1 system-ui,sans-serif;
pointer-events:none;white-space:nowrap;animation:spark-keyhint-out .6s ease ${KEY_HINT_SECONDS}s forwards}
.spark-keyhint span{display:flex;gap:6px;align-items:center}
.spark-keyhint kbd{min-width:28px;padding:5px 8px;border-radius:7px;background:#fff;color:#0e1024;
font:700 14px/1 system-ui,sans-serif;text-align:center;box-shadow:0 2px 0 #9aa3c7}
.spark-keyhint.spark-keyhint-done{animation:spark-keyhint-out .4s ease forwards}
@keyframes spark-keyhint-out{to{opacity:0;visibility:hidden}}`;

/**
 * Shows the hint over the game (inside its own page or frame). Returns a function that removes
 * it. Does nothing without a DOM.
 */
export function showKeyHint(hint: KeyHint, win: Window = window): () => void {
  const doc = win.document;
  const style = doc.createElement('style');
  style.textContent = STYLE;
  const box = doc.createElement('div');
  box.className = 'spark-keyhint';
  box.setAttribute('role', 'note');
  box.dataset.testid = 'key-hint';
  for (const [keys, does] of hint) {
    const group = doc.createElement('span');
    for (const key of keys) {
      const cap = doc.createElement('kbd');
      cap.textContent = key;
      group.append(cap);
    }
    group.append(` ${does}`);
    box.append(group);
  }
  doc.head.append(style);
  doc.body.append(box);
  // The first key press (or click, for click games) means the player has got it.
  const done = () => box.classList.add('spark-keyhint-done');
  win.addEventListener('keydown', done, { once: true });
  return () => {
    win.removeEventListener('keydown', done);
    box.remove();
    style.remove();
  };
}
