import { describe, expect, it } from 'vitest';
import { overlaps, type Body } from './collision.js';

const box = (x: number, y: number, size = 20, shape: Body['shape'] = 'rect'): Body => ({
  x,
  y,
  width: size,
  height: size,
  shape,
});

describe('overlaps', () => {
  it('rect vs rect', () => {
    expect(overlaps(box(0, 0), box(19, 0))).toBe(true);
    expect(overlaps(box(0, 0), box(20, 0))).toBe(false); // Touching edges don't count.
    expect(overlaps(box(0, 0), box(15, 15))).toBe(true);
  });

  it('circle vs circle uses the distance between centers', () => {
    expect(overlaps(box(0, 0, 20, 'circle'), box(15, 15, 20, 'circle'))).toBe(false); // 21.2 apart
    expect(overlaps(box(0, 0, 20, 'circle'), box(10, 10, 20, 'circle'))).toBe(true);
  });

  it('circle vs rect uses the closest point of the rect', () => {
    // Box corners are not inside the circle even though the boxes overlap.
    expect(overlaps(box(0, 0, 20, 'circle'), box(18, 18))).toBe(false);
    expect(overlaps(box(18, 0), box(0, 0, 20, 'circle'))).toBe(true);
  });

  it('uses the smaller side for a circle in a long box', () => {
    const wide: Body = { x: 0, y: 0, width: 100, height: 20, shape: 'circle' };
    expect(overlaps(wide, box(30, 0, 2))).toBe(false);
  });

  it('none never touches', () => {
    expect(overlaps(box(0, 0, 20, 'none'), box(0, 0))).toBe(false);
  });
});
