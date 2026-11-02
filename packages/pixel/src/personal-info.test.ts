import { describe, expect, it } from 'vitest';
import { removePersonalInfo } from './personal-info.js';

describe('removePersonalInfo', () => {
  it.each([
    ['email me at sam.k@example.com', 'email', 'email me at [removed]'],
    ['call 555-123-4567 ok', 'phone', 'call [removed] ok'],
    ['my game is at www.mygame.com', 'url', 'my game is at [removed]'],
    ['I live at 42 Maple Street', 'address', 'I live at [removed]'],
    ['I go to Lincoln Elementary', 'school', 'I [removed]'],
    [
      'my name is Sam Jones and I like dragons',
      'full-name',
      'my name is [removed] and I like dragons',
    ],
  ])('removes %s', (text, kind, out) => {
    const result = removePersonalInfo(text);
    expect(result.found).toContain(kind);
    expect(result.text).toBe(out);
  });

  it('leaves ordinary game talk alone', () => {
    for (const text of [
      'a dragon that collects 50 stars',
      'i am happy today',
      'I want 3 levels and a big boss at level 3',
      'make the cat run super fast!!!',
    ])
      expect(removePersonalInfo(text)).toEqual({ text, found: [] });
  });
});
