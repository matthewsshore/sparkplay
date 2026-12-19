import { describe, expect, it } from 'vitest';
import { buildPictureMatch } from './real';

describe('picture match on builds', () => {
  it('is off unless the owners turn it on (new spend in the app)', () => {
    expect(buildPictureMatch({})).toBe(false);
    expect(buildPictureMatch({ SPARKPLAY_BUILD_PICTURE_MATCH: 'off' })).toBe(false);
    expect(buildPictureMatch({ SPARKPLAY_BUILD_PICTURE_MATCH: 'on' })).toBe(true);
  });
});
