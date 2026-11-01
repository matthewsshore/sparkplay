/**
 * Overlap tests between entity bodies. Positions are centers; `rect` bodies are the entity's
 * box, `circle` bodies the largest circle that fits in it, `none` never touches anything.
 */
export type BodyShape = 'rect' | 'circle' | 'none';

export interface Body {
  x: number;
  y: number;
  width: number;
  height: number;
  shape: BodyShape;
}

/** True if the two bodies overlap (touching edges don't count). */
export function overlaps(a: Body, b: Body): boolean {
  if (a.shape === 'none' || b.shape === 'none') return false;
  if (a.shape === 'rect' && b.shape === 'rect') {
    return (
      Math.abs(a.x - b.x) * 2 < a.width + b.width && Math.abs(a.y - b.y) * 2 < a.height + b.height
    );
  }
  if (a.shape === 'circle' && b.shape === 'circle') {
    const r = radius(a) + radius(b);
    return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;
  }
  const [circle, rect] = a.shape === 'circle' ? [a, b] : [b, a];
  // Closest point of the rectangle to the circle's center.
  const nearestX = clamp(circle.x, rect.x - rect.width / 2, rect.x + rect.width / 2);
  const nearestY = clamp(circle.y, rect.y - rect.height / 2, rect.y + rect.height / 2);
  const r = radius(circle);
  return (circle.x - nearestX) ** 2 + (circle.y - nearestY) ** 2 < r * r;
}

function radius(body: Body): number {
  return Math.min(body.width, body.height) / 2;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
