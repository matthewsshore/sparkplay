import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BACKGROUND_COLOR,
  DEFAULT_GAME_HEIGHT,
  DEFAULT_GAME_WIDTH,
  DEFAULT_TITLE,
  resolveGameOptions,
} from './config.js';

describe('resolveGameOptions', () => {
  it('fills in defaults when only parent is given', () => {
    expect(resolveGameOptions({ parent: 'game' })).toEqual({
      parent: 'game',
      width: DEFAULT_GAME_WIDTH,
      height: DEFAULT_GAME_HEIGHT,
      backgroundColor: DEFAULT_BACKGROUND_COLOR,
      title: DEFAULT_TITLE,
    });
  });

  it('keeps explicit values', () => {
    const resolved = resolveGameOptions({
      parent: 'root',
      width: 800,
      height: 600,
      backgroundColor: '#ABCDEF',
      title: 'Hello',
    });
    expect(resolved).toMatchObject({ width: 800, height: 600, backgroundColor: '#ABCDEF' });
    expect(resolved.title).toBe('Hello');
  });

  it.each([0, -1, 1.5, 5000, Number.NaN])('rejects bad width %s', (width) => {
    expect(() => resolveGameOptions({ parent: 'game', width })).toThrow(/"width" must be/);
  });

  it('rejects a bad height', () => {
    expect(() => resolveGameOptions({ parent: 'game', height: 0 })).toThrow(/"height" must be/);
  });

  it.each(['red', '#fff', '1b1a2e', '#1b1a2eff'])('rejects bad color %s', (backgroundColor) => {
    expect(() => resolveGameOptions({ parent: 'game', backgroundColor })).toThrow(
      /"backgroundColor" must look like/,
    );
  });

  it('rejects an empty parent id', () => {
    expect(() => resolveGameOptions({ parent: '  ' })).toThrow(/"parent" must be/);
  });
});
