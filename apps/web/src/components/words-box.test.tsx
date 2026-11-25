import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { KID_WORDS_MAX, PICTURE_CHANGE_MAX } from '@sparkplay/pixel';
import { GUIDED_TEXT_MAX } from '@/kid/guided';
import { ALMOST_FULL, WordsBox } from './words-box';

const box = (words: string) =>
  renderToStaticMarkup(
    <WordsBox id="w" max={KID_WORDS_MAX} placeholder="Make my own" defaultValue={words} />,
  );

describe("the kid's own words", () => {
  it('have one limit, 300, for the screens, the server and picture changes', () => {
    expect(KID_WORDS_MAX).toBe(300);
    expect(GUIDED_TEXT_MAX).toBe(KID_WORDS_MAX);
    expect(PICTURE_CHANGE_MAX).toBe(KID_WORDS_MAX);
  });

  it('a box that grows to several lines and says "Almost full!" near the limit', () => {
    const idea =
      'A purple dragon made of clouds with golden horns and rainbow wings who breathes bubbles instead of fire';
    const html = box(idea);
    expect(html).toContain('<textarea');
    expect(html).toContain('maxLength="300"');
    expect(html).not.toContain('Almost full!');
    expect(box('x'.repeat(KID_WORDS_MAX - ALMOST_FULL))).toContain('Almost full!');
    expect(box('x'.repeat(KID_WORDS_MAX))).toContain('full! Send it to Pixel.');
  });
});
