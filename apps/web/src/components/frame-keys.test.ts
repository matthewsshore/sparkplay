import { describe, expect, it } from 'vitest';
import { keyBelongsToGame } from './frame-keys';

describe('the keyboard stays with the game', () => {
  it('hands game keys to the game, but not while typing on the page', () => {
    expect(keyBelongsToGame('ArrowUp', { tagName: 'BODY' })).toBe(true);
    expect(keyBelongsToGame('KeyW', { tagName: 'BUTTON' })).toBe(true);
    expect(keyBelongsToGame('ArrowUp', { tagName: 'INPUT' })).toBe(false);
    expect(keyBelongsToGame('Space', { tagName: 'TEXTAREA' })).toBe(false);
    expect(keyBelongsToGame('KeyQ', { tagName: 'BODY' })).toBe(false);
    expect(keyBelongsToGame('ArrowLeft', null)).toBe(true);
  });
});
