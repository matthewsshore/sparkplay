import { describe, expect, it } from 'vitest';
import { didYouMean, editDistance, quoteList } from './errors.js';

describe('editDistance', () => {
  it('counts inserts, deletes and replacements', () => {
    expect(editDistance('star', 'star')).toBe(0);
    expect(editDistance('strar', 'star')).toBe(1);
    expect(editDistance('flyng', 'flying')).toBe(1);
    expect(editDistance('', 'abc')).toBe(3);
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });
});

describe('didYouMean', () => {
  it('finds a close match, ignoring case', () => {
    expect(didYouMean('Platformr', ['flying', 'platformer'])).toBe('platformer');
  });

  it('returns nothing when no candidate is close', () => {
    expect(didYouMean('banana', ['flying', 'platformer'])).toBeUndefined();
    expect(didYouMean('x', [])).toBeUndefined();
  });
});

describe('quoteList', () => {
  it('quotes values and shortens long lists', () => {
    expect(quoteList(['a', 'b'])).toBe('"a", "b"');
    expect(quoteList([])).toBe('(none)');
    const many = Array.from({ length: 25 }, (_, i) => `v${i}`);
    expect(quoteList(many)).toMatch(/"v19", and 5 more$/);
  });
});
