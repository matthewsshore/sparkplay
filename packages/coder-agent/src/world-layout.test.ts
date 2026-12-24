import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { readyWorldLook } from './world-look.js';
import {
  attachLayout,
  OPEN_HILLS,
  scenerySlot,
  withLayout,
  type WorldPlan,
} from './world-layout.js';
import { writeGame } from './writer.js';

const reference = (id: string) =>
  JSON.parse(
    readFileSync(join(repoRoot, 'games/reference', id, 'src/manifest.json'), 'utf8'),
  ) as GameManifest;
/** A walk-around 3D game on a flat floor. */
const flat = (): GameManifest => {
  const game = reference('pup-park-3d');
  return { ...game, scenes: game.scenes.map((scene) => ({ ...scene, ground: undefined })) };
};
const look = (value: string) => readyWorldLook({ flavor: { setting: { value } } })!;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'layout-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('withLayout', () => {
  const plan = look('a sunny beach').look!.layout!;

  it('gives each of the picture’s things its own slot, in a valid manifest', () => {
    const { manifest, layout } = withLayout(flat(), plan)!;
    expect(layout.right).toBe('water');
    expect(manifest.assets[scenerySlot('palm-tree')]).toEqual({ kind: 'terrain' });
    const dressed = { ...manifest, display: { ...manifest.display, look: { layout } } };
    expect(GameManifestSchema.safeParse(dressed).error).toBeUndefined();
  });

  it('keeps a ground color the kid asked for', () => {
    expect(withLayout(flat(), plan, '#ff88cc')!.layout.land).toBe('#ff88cc');
  });

  it('leaves games with a world of their own alone', () => {
    expect(withLayout(reference('hill-3d'), plan)).toBeUndefined(); // A shaped ground.
    expect(withLayout(reference('meadow-3d'), plan)).toBeUndefined(); // Side view.
    expect(withLayout(reference('bunny-garden-dash'), plan)).toBeUndefined(); // 2D.
    const themed = flat();
    themed.display = { ...themed.display, theme: 'space-station' };
    expect(withLayout(themed, plan)).toBeUndefined();
  });
});

describe('the ready worlds’ layouts', () => {
  const index = JSON.parse(readFileSync(join(repoRoot, 'assets/looks/index.json'), 'utf8')) as {
    id: string;
    words: string[];
    layout?: WorldPlan;
  }[];

  it('has one for every place but the space station (a theme’s room)', () => {
    expect(index.filter((e) => !e.layout).map((e) => e.id)).toEqual(['space-station']);
  });

  it.each(index.filter((e) => e.layout).map((e) => [e.id, e.layout!] as const))(
    '%s: every thing has a model',
    (_, plan) => {
      const pack = attachLayout(plan, dir);
      expect(Object.keys(pack).sort()).toEqual(plan.things.map((t) => scenerySlot(t.name)).sort());
      for (const file of Object.values(pack))
        expect(existsSync(join(dir, 'public', file))).toBe(true);
    },
  );
});

describe('writeGame', () => {
  it('writes a flat walk-around game with its world’s land and models', () => {
    const { dir: game } = writeGame(flat(), undefined, {
      id: 'g',
      root: dir,
      look: look('castle'),
    });
    const read = (file: string) =>
      JSON.parse(readFileSync(join(game, 'src', file), 'utf8')) as never;
    const manifest: GameManifest = read('manifest.json');
    const pack: Record<string, string> = read('asset-pack.json');
    expect(manifest.display?.look?.layout).toMatchObject({ right: 'river', path: 'ground' });
    expect(pack['scenery-castle-tower']).toBe('models/kenney-castle/tower-square.glb');
    // The game's own pieces keep their models.
    expect(pack.crate).toMatch(/crate\.glb$/);
  });

  it('draws open hills around a made world with no plan of its own', () => {
    const made = look('castle');
    const { dir: game } = writeGame(flat(), undefined, {
      id: 'g',
      root: dir,
      look: { ...made, look: { ...made.look!, layout: OPEN_HILLS } },
    });
    const manifest = JSON.parse(
      readFileSync(join(game, 'src/manifest.json'), 'utf8'),
    ) as GameManifest;
    expect(manifest.display?.look?.layout).toEqual(OPEN_HILLS);
  });
});
