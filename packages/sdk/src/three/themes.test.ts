import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GAME_THEMES } from '@sparkplay/spec';
import { layoutRoom, themePieces, THEMES, tileSize } from './themes.js';

const repo = join(import.meta.dirname, '../../../..');

describe('world themes', () => {
  it('has a layout for every theme the manifest allows, with every piece in its pack', () => {
    for (const id of GAME_THEMES) {
      const theme = THEMES[id];
      const pack = join(repo, 'assets/packs', theme.pack);
      for (const piece of themePieces(theme))
        expect(existsSync(join(pack, 'models', `${piece}.glb`)), piece).toBe(true);
      const catalog = JSON.parse(readFileSync(join(pack, 'catalog.json'), 'utf8')) as {
        shared: string[];
      };
      expect(catalog.shared).toContain('models/Textures/colormap.png');
    }
  });

  it('builds the same room every time, with furniture only outside the play area', () => {
    const theme = THEMES['space-station'];
    const room = layoutRoom(theme, 720, 1280, 'Star Station');
    expect(layoutRoom(theme, 720, 1280, 'Star Station')).toEqual(room);
    expect(layoutRoom(theme, 720, 1280, 'Other')).not.toEqual(room);
    const T = tileSize(720, 1280);
    expect(T).toBe(120);
    const { x0, y0, x1, y1 } = room.bounds;
    // The floor covers the play area plus a strip at least a tile wide round it.
    expect(x0).toBeLessThanOrEqual(-T);
    expect(y0).toBeLessThanOrEqual(-T);
    expect(x1).toBeGreaterThanOrEqual(720 + T);
    expect(y1).toBeGreaterThanOrEqual(1280 + T);
    const of = (kind: string) => room.placements.filter((p) => p.kind === kind);
    expect(of('floor')).toHaveLength(((x1 - x0) / T) * ((y1 - y0) / T));
    const props = of('prop');
    expect(props.length).toBeGreaterThan(6);
    for (const p of props) {
      const inside = p.x > -T / 4 && p.x < 720 + T / 4 && p.y > -T / 4 && p.y < 1280 + T / 4;
      expect(inside, `${p.piece} at ${p.x},${p.y}`).toBe(false);
    }
    // Walls on the far, left and right edges; a rail on the near edge; one door.
    for (const w of of('wall')) expect(w.y === y0 || w.x === x0 || w.x === x1).toBe(true);
    for (const r of of('rail')) expect(r.y).toBe(y1);
    expect(of('wall').filter((w) => w.piece === theme.door)).toHaveLength(1);
    // Floor tops sit at 0, where the game's things stand.
    for (const f of of('floor')) expect(f.lift).toBeCloseTo(-0.3 * T);
  });
});
