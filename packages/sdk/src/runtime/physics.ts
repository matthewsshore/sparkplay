/**
 * Moving a box through solid boxes, one axis at a time, in small sub-steps so fast movers
 * can't pass through thin platforms. All boxes are centered on (x, y).
 */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SolidBox extends Box {
  /** Only blocks things falling onto it from above (jump-through platform). */
  oneWay: boolean;
}

export interface MoveResult {
  x: number;
  y: number;
  /** Landed on a solid or the bottom edge while moving down. */
  onGround: boolean;
  /** Bumped a solid or the top edge while moving up. */
  hitCeiling: boolean;
  /** Bumped a solid or a side edge while moving sideways. */
  hitWall: boolean;
}

/** Largest distance moved per sub-step, in pixels. */
const MAX_SUBSTEP = 8;
const EPSILON = 1e-6;

function overlapsBox(a: Box, b: Box): boolean {
  return (
    Math.abs(a.x - b.x) * 2 < a.width + b.width - EPSILON &&
    Math.abs(a.y - b.y) * 2 < a.height + b.height - EPSILON
  );
}

/**
 * Moves `box` by (`dx`, `dy`) pixels, stopping at solids and at the edges of a world of
 * `bounds` size. Solids the box already overlaps (e.g. it spawned inside one) never trap it.
 */
export function moveAndCollide(
  box: Box,
  dx: number,
  dy: number,
  solids: readonly SolidBox[],
  bounds: { width: number; height: number },
): MoveResult {
  const result: MoveResult = {
    x: box.x,
    y: box.y,
    onGround: false,
    hitCeiling: false,
    hitWall: false,
  };
  const current: Box = { ...box };
  // Ignore solids we start inside, so a bad spawn can't freeze the player.
  const active = solids.filter((s) => !overlapsBox(current, s));
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_SUBSTEP));
  const stepX = dx / steps;
  const stepY = dy / steps;

  for (let i = 0; i < steps; i++) {
    if (stepX !== 0 && !result.hitWall) {
      current.x += stepX;
      for (const s of active) {
        if (s.oneWay || !overlapsBox(current, s)) continue;
        current.x =
          stepX > 0 ? s.x - (s.width + current.width) / 2 : s.x + (s.width + current.width) / 2;
        result.hitWall = true;
      }
    }
    if (stepY !== 0 && !result.onGround && !result.hitCeiling) {
      const previousBottom = current.y + current.height / 2;
      current.y += stepY;
      for (const s of active) {
        if (!overlapsBox(current, s)) continue;
        const top = s.y - s.height / 2;
        if (s.oneWay && (stepY < 0 || previousBottom > top + EPSILON)) continue;
        if (stepY > 0) {
          current.y = top - current.height / 2;
          result.onGround = true;
        } else {
          current.y = s.y + (s.height + current.height) / 2;
          result.hitCeiling = true;
        }
      }
    }
  }

  // World edges. The bottom edge is ground.
  const halfW = current.width / 2;
  const halfH = current.height / 2;
  if (current.x < halfW || current.x > bounds.width - halfW) {
    current.x = Math.min(bounds.width - halfW, Math.max(halfW, current.x));
    if (dx !== 0) result.hitWall = true;
  }
  if (current.y <= halfH && dy < 0) result.hitCeiling = true;
  if (current.y >= bounds.height - halfH && dy >= 0) result.onGround = true;
  current.y = Math.min(bounds.height - halfH, Math.max(halfH, current.y));

  result.x = current.x;
  result.y = current.y;
  return result;
}

/** True if `box` is standing on a solid or the bottom edge (touching from above). */
export function isStanding(
  box: Box,
  solids: readonly SolidBox[],
  bounds: { width: number; height: number },
): boolean {
  const bottom = box.y + box.height / 2;
  if (bottom >= bounds.height - EPSILON) return true;
  return solids.some((s) => {
    const top = s.y - s.height / 2;
    return (
      Math.abs(bottom - top) < 0.5 && Math.abs(box.x - s.x) * 2 < box.width + s.width - EPSILON
    );
  });
}
