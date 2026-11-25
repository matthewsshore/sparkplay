'use client';
/**
 * Keeps the keyboard with the game: the page gives its game frame the keyboard when the game
 * loads, and again when a game key (arrows, WASD, Space) is pressed while the page itself has
 * it (after a click outside the game), so arrow keys always move the hero. Without this the keys
 * went to the page and only the mouse worked (adult test, 2026-11-25).
 */
import { useEffect } from 'react';

/** The keys games use: pressing one while the page has the keyboard hands it to the game. */
export const GAME_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'Space',
]);

/** True when a key pressed on the page should go to the game instead. */
export function keyBelongsToGame(
  code: string,
  focused: { tagName: string; isContentEditable?: boolean } | null,
): boolean {
  if (!GAME_KEYS.has(code)) return false;
  // Typing in a box on the page (a name, a change request) keeps its keys.
  const tag = focused?.tagName ?? 'BODY';
  return !(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || focused?.isContentEditable);
}

export function FrameKeys({ frameId }: { frameId: string }) {
  useEffect(() => {
    const frame = document.getElementById(frameId) as HTMLIFrameElement | null;
    if (!frame) return;
    const give = () => {
      frame.focus();
      frame.contentWindow?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement === frame) return;
      if (!keyBelongsToGame(e.code, document.activeElement)) return;
      e.preventDefault(); // Arrow keys and Space would scroll the page.
      give();
    };
    frame.addEventListener('load', give);
    window.addEventListener('keydown', onKey);
    give();
    return () => {
      frame.removeEventListener('load', give);
      window.removeEventListener('keydown', onKey);
    };
  }, [frameId]);
  return null;
}
