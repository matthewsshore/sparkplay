import { describe, expect, it } from 'vitest';
import { clipFor } from './animation.js';

const kenney = new Set(['static', 'idle', 'walk', 'sprint', 'jump', 'fall', 'crouch', 'sit']);

describe('clipFor', () => {
  it('picks idle, walk, sprint, jump and fall from velocity (pixels per second)', () => {
    expect(clipFor(0, 0, kenney)).toBe('idle');
    expect(clipFor(150, 0, kenney)).toBe('walk');
    expect(clipFor(-300, 0, kenney)).toBe('sprint');
    expect(clipFor(100, -400, kenney)).toBe('jump');
    expect(clipFor(0, 500, kenney)).toBe('fall');
  });

  it('falls back to what the model has, or nothing', () => {
    expect(clipFor(300, 0, new Set(['walk']))).toBe('walk');
    expect(clipFor(0, 500, new Set(['jump']))).toBe('jump');
    expect(clipFor(0, 0, new Set(['static']))).toBe('static');
    expect(clipFor(0, 0, new Set())).toBeUndefined();
  });

  it('uses "run" for packs that call it that (people and animals)', () => {
    expect(clipFor(150, 0, new Set(['idle', 'run', 'jump']))).toBe('run');
    expect(clipFor(300, 0, new Set(['idle', 'walk', 'run']))).toBe('run');
    expect(clipFor(150, 0, new Set(['idle', 'walk', 'run']))).toBe('walk');
  });
});
