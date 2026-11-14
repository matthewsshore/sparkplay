import { describe, expect, it } from 'vitest';
import { keyHint } from './key-hint.js';

const text = (hint: ReturnType<typeof keyHint>) =>
  hint?.map(([keys, does]) => `${keys.join(' ')} ${does}`).join(' · ') ?? null;

describe('keyboard hint', () => {
  it('names the keys each movement style uses', () => {
    expect(text(keyHint('platformer', 'buttons'))).toBe('← → move · Space jump');
    expect(text(keyHint('auto-runner', 'buttons'))).toBe('Space jump');
    expect(text(keyHint('flying', 'tap'))).toBe('Space flap');
    expect(text(keyHint('top-down', 'buttons'))).toBe('← ↑ ↓ → move');
    expect(text(keyHint('tap-to-move', 'tap'))).toBe('Click where to go');
  });

  it('says to click in tapping games, and nothing when there is nothing to press', () => {
    expect(text(keyHint(undefined, 'tap'))).toBe('Click to play');
    expect(keyHint(undefined, undefined)).toBeNull();
  });
});
