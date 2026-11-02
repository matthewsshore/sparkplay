import { describe, expect, it } from 'vitest';
import { PATROL_DEFAULT_SPEED, patrolVelocity } from './patrol.js';

describe('patrolVelocity', () => {
  const patrol = { type: 'patrol', distance: 100 } as const;

  it('moves toward the current direction at the default speed', () => {
    expect(patrolVelocity(patrol, 50, { origin: 50, dir: 1 }).velocity).toBe(PATROL_DEFAULT_SPEED);
    expect(patrolVelocity({ ...patrol, speed: 30 }, 50, { origin: 50, dir: -1 }).velocity).toBe(
      -30,
    );
  });

  it('turns around at either end of its path', () => {
    expect(patrolVelocity(patrol, 99.5, { origin: 50, dir: 1 })).toEqual({
      velocity: -PATROL_DEFAULT_SPEED,
      state: { origin: 50, dir: -1 },
    });
    expect(patrolVelocity(patrol, 0.5, { origin: 50, dir: -1 }).state.dir).toBe(1);
  });
});
