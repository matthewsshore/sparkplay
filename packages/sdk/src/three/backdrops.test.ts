import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BACKDROP_PIECES, GAME_BACKDROPS } from '@sparkplay/spec';
import { BACKDROPS, backdropRefs, layoutBackdrop } from './backdrops.js';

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
