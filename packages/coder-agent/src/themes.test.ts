import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  GameManifestSchema,
  GameSpecSchema,
  type GameManifest,
  type GameSpec,
} from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { loadLibrary, pickModels, withSpecView } from './models.js';
import { attachTheme, pickTheme, THEME_PACKS } from './themes.js';

const read = (path: string): unknown => JSON.parse(readFileSync(join(repoRoot, path), 'utf8'));
const walkAround = (): GameManifest =>
  GameManifestSchema.parse(read('games/reference/cat-vs-broccoli/src/manifest.json'));
const sideOn = (): GameManifest =>
  GameManifestSchema.parse(read('games/reference/fox-forest/src/manifest.json'));
const plan = (setting: string, title = 'My Game'): GameSpec => {
  const spec = GameSpecSchema.parse(read('packages/spec/examples/cat-vs-broccoli.json'));
  return {
    ...spec,
    core: { ...spec.core, goal: { ...spec.core.goal, value: 'grab the snacks' } },
    flavor: {
      ...spec.flavor,
      setting: { value: setting, source: 'kid', locked: false },
      title: { value: title, source: 'kid', locked: false },
    },
  };
};
/** A walk-around manifest whose floor and scene have neutral names. */
const neutral = () => {
  const m = walkAround();
  const floor = m.scenes[0]!.background![0]!.slot;
  return {
    ...m,
    assets: { ...m.assets, floor: m.assets[floor]! },
    scenes: m.scenes.map((s) => ({ ...s, id: 'level', background: [{ slot: 'floor' }] })),
  };
};
const temps: string[] = [];
afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('world themes', () => {
  it('puts walk-around games set on a space station, ship or lab on the space station', () => {
    expect(pickTheme(neutral(), plan('a big space station'))).toBe('space-station');
    expect(pickTheme(neutral(), plan('inside a spaceship'))).toBe('space-station');
    expect(pickTheme(neutral(), plan('a secret lab'))).toBe('space-station');
    // Space words with no other place: the station is the closest world.
    expect(pickTheme(neutral(), plan('outer space', 'Alien Escape'))).toBe('space-station');
  });

  it('leaves other places, and side-on games, without a theme', () => {
    expect(pickTheme(walkAround(), plan('a messy kitchen'))).toBeUndefined();
    expect(pickTheme(neutral(), plan('a sunny garden', 'Space Bunny'))).toBeUndefined();
    expect(pickTheme(neutral(), plan('a garden', 'Bunny collects stars'))).toBeUndefined();
    expect(pickTheme(sideOn(), plan('a space station'))).toBeUndefined();
  });

  it('sets display.theme for 3D games only', () => {
    const spec = plan('a space station');
    const threeD = {
      ...spec,
      flavor: {
        ...spec.flavor,
        view: { value: '3d' as const, source: 'kid' as const, locked: false },
      },
    };
    expect(withSpecView(neutral(), threeD).display?.theme).toBe('space-station');
    const flat = {
      ...spec,
      flavor: {
        ...spec.flavor,
        view: { value: '2d' as const, source: 'kid' as const, locked: false },
      },
    };
    expect(withSpecView(neutral(), flat).display?.theme).toBeUndefined();
  });

  it('copies the theme pieces, texture and license into a launch', () => {
    const dir = mkdtempSync(join(tmpdir(), 'theme-'));
    temps.push(dir);
    expect(attachTheme('space-station', dir)).toBe(true);
    const out = join(dir, 'public', 'models', THEME_PACKS['space-station']);
    for (const file of [
      'floor-panel.glb',
      'wall.glb',
      'computer-system.glb',
      'Textures/colormap.png',
      'License.txt',
    ])
      expect(existsSync(join(out, file)), file).toBe(true);
  });

  it("a themed game's scenery comes from the theme's kit", () => {
    const manifest = walkAround();
    manifest.assets.crate = { kind: 'terrain' };
    manifest.entities.crate = { asset: 'crate', behaviors: [] };
    const plain = pickModels(manifest, loadLibrary());
    const themed = pickModels(
      { ...manifest, display: { view: '3d', theme: 'space-station' } },
      loadLibrary(),
    );
    expect(plain.crate).toBe('kenney-platformer-3d/crate');
    expect(themed.crate).toBe('kenney-space-station/skip');
    // A space game's alien is the space kit's alien, not the platformer's purple blob.
    const aliens = walkAround();
    aliens.assets.alien = { kind: 'enemy' };
    aliens.entities.alien = { asset: 'alien', behaviors: [] };
    expect(
      pickModels({ ...aliens, display: { view: '3d', theme: 'space-station' } }, loadLibrary())
        .alien,
    ).toBe('kenney-space/alien');
  });
});
