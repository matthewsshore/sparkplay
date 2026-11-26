import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { guidedStep } from '@sparkplay/pixel';

const CLIPS = join(import.meta.dirname, '../../public/clips');

describe("the journey's clips", () => {
  it('every kind of game and every way to win has its clip (pnpm clips)', () => {
    for (const step of ['kind', 'goal'] as const)
      for (const card of guidedStep(step, 9, {}).cards)
        expect(existsSync(join(CLIPS, `${card.id}.webp`)), `${step}: ${card.id}`).toBe(true);
  });
});
