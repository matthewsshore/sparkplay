import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BACKDROP_PIECES, GAME_BACKDROPS } from '@sparkplay/spec';
import { BACKDROPS, backdropRefs, layoutBackdrop, sceneryRows } from './backdrops.js';

const repo = join(import.meta.dirname, '../../../..');

describe('backdrops', () => {
  it('has a backdrop for every id the manifest allows, using only models the builder copies', () => {
    for (const id of GAME_BACKDROPS) {
      expect(BACKDROPS[id]).toBeDefined();
      for (const ref of backdropRefs(id)) {
        expect(BACKDROP_PIECES[id]).toContain(ref);
        const [pack, model] = ref.split('/');
        expect(existsSync(join(repo, 'assets/packs', pack!, 'models', `${model}.glb`)), ref).toBe(
          true,
        );
      }
    }
  });

  it('lays out the same scenery every time, behind the level and past both ends', () => {
    const items = layoutBackdrop('forest', 40, 20, 'Fox Forest');
    expect(layoutBackdrop('forest', 40, 20, 'Fox Forest')).toEqual(items);
    expect(layoutBackdrop('forest', 40, 20, 'Other')).not.toEqual(items);
    const models = items.filter((i) => i.kind === 'model');
    expect(models.length).toBeGreaterThan(15);
    for (const m of models) {
      expect(m.z).toBeLessThan(-4);
      expect(m.y).toBe(-20); // trees stand on the ground
    }
    expect(Math.min(...models.map((m) => m.x))).toBeLessThan(0);
    expect(Math.max(...models.map((m) => m.x))).toBeGreaterThan(40);
    // Clouds float in the upper part of the sky.
    for (const c of items.filter((i) => i.kind === 'cloud')) expect(c.y).toBeGreaterThan(-20 * 0.4);
  });

  it('space rocks float, castle walls stand in a straight line, the sky is only clouds', () => {
    const space = layoutBackdrop('space', 40, 20, 'x');
    expect(space.filter((i) => i.kind === 'model').every((m) => m.y > -20)).toBe(true);
    expect(space.some((i) => i.kind === 'planet')).toBe(true);
    const walls = layoutBackdrop('castle', 40, 20, 'x').filter(
      (i) => i.kind === 'model' && i.z === -20,
    );
    expect(walls.length).toBeGreaterThan(5);
    expect(walls.every((w) => w.kind === 'model' && w.turn === 0)).toBe(true);
    const sky = layoutBackdrop('sky', 40, 20, 'x');
    expect(sky.every((i) => i.kind === 'cloud')).toBe(true);
  });
});

describe("a backdrop from the place's own models", () => {
  const desert = [
    { model: 'kenney-nature/cactus-tall', size: 'medium' as const },
    { model: 'kenney-nature/tree-palm', size: 'large' as const },
    { model: 'kenney-nature/flower-red-a', size: 'small' as const },
  ];
  it('makes its rows of them: small things near, large ones far back', () => {
    const rows = sceneryRows(desert);
    expect(rows.map((r) => r.z)).toEqual([-6, -8, -11, -22]);
    expect(rows[0]!.pieces).toEqual([['kenney-nature/flower-red-a', 1]]);
    expect(rows[1]!.pieces).toEqual([['kenney-nature/cactus-tall', 1]]);
    expect(rows[3]!.pieces).toEqual([['kenney-nature/tree-palm', 1]]);
    // A medium thing is never drawn as tall as a large one.
    expect(rows[1]!.height[1]).toBeLessThan(rows[2]!.height[0]);
    // A volcano got the jungle's palms; a desert now gets its own (and the sky's clouds).
    expect(backdropRefs('jungle', desert).sort()).toEqual(desert.map((d) => d.model).sort());
    const items = layoutBackdrop('sky', 100, 50, 'level', desert);
    const models = new Set(items.flatMap((i) => (i.kind === 'model' ? [i.ref] : [])));
    expect([...models].sort()).toEqual(desert.map((d) => d.model).sort());
    expect(items.some((i) => i.kind === 'cloud')).toBe(true);
  });
  it('sizes pieces by what the camera shows, not by the whole level', () => {
    // A side view that zooms in to half the level's height draws each piece half as tall, so
    // it looks the same size on screen; the pieces still stand on the level's ground.
    const tallest = (items: ReturnType<typeof layoutBackdrop>) =>
      Math.max(...items.flatMap((i) => (i.kind === 'model' ? [i.height] : [])));
    const whole = layoutBackdrop('sky', 100, 50, 'level', desert);
    const zoomed = layoutBackdrop('sky', 100, 50, 'level', desert, 25);
    // The tallest row is 0.45-0.7 of the height it's sized by.
    expect(tallest(whole)).toBeGreaterThan(25 * 0.7);
    expect(tallest(zoomed)).toBeLessThanOrEqual(25 * 0.7);
    for (const item of zoomed) if (item.kind === 'model') expect(item.y).toBe(-50);
  });
});
