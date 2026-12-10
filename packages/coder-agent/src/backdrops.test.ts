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
import { attachBackdrop, pickBackdrop } from './backdrops.js';
import { repoRoot } from './manual.js';
import { withSpecView } from './models.js';
import { writeGame } from './writer.js';

const read = (path: string): unknown => JSON.parse(readFileSync(join(repoRoot, path), 'utf8'));
const sideOn = (): GameManifest =>
  GameManifestSchema.parse(read('games/reference/fox-forest/src/manifest.json'));
const walkAround = (): GameManifest =>
  GameManifestSchema.parse(read('games/reference/cat-vs-broccoli/src/manifest.json'));
/** A side-view manifest whose scene and background names say nothing about a place. */
const neutral = () => {
  const m = sideOn();
  const assets = { ...m.assets, bg: { kind: 'background' as const } };
  return {
    ...m,
    title: 'Game',
    assets,
    scenes: m.scenes.map((s, i) => ({ ...s, id: `level-${i}`, background: [{ slot: 'bg' }] })),
  };
};
const plan = (setting: string): GameSpec => {
  const spec = GameSpecSchema.parse(read('packages/spec/examples/dragon-star-dash.json'));
  return {
    ...spec,
    core: {
      ...spec.core,
      goal: { ...spec.core.goal, value: 'grab the things' },
      hero: { role: { value: 'a hero', source: 'kid', locked: false } },
    },
    flavor: {
      ...spec.flavor,
      setting: { value: setting, source: 'kid', locked: false },
      title: { value: 'My Game', source: 'kid', locked: false },
      view: { value: '3d', source: 'kid', locked: false },
    },
  };
};
const temps: string[] = [];
afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('backdrops for side-view games', () => {
  it("picks the backdrop from the kid's place", () => {
    expect(pickBackdrop(neutral(), plan('a sunny forest with mushrooms'))).toBe('forest');
    expect(pickBackdrop(neutral(), plan('a castle in the clouds'))).toBe('castle');
    expect(pickBackdrop(neutral(), plan('the jungle'))).toBe('jungle');
    expect(pickBackdrop(neutral(), plan('icy hills with igloos'))).toBe('snow');
    expect(pickBackdrop(neutral(), plan('a tropical island beach'))).toBe('jungle');
    expect(pickBackdrop(neutral(), plan('a sandy beach'))).toBe('beach');
    expect(pickBackdrop(neutral(), plan('outer space'))).toBe('space');
    expect(pickBackdrop(neutral(), plan('a rainbow in the sky'))).toBe('sky');
    expect(pickBackdrop(neutral(), plan('city rooftops'))).toBe('sky');
  });

  it('leaves walk-around games alone and only dresses 3D games', () => {
    expect(pickBackdrop(walkAround(), plan('a forest'))).toBeUndefined();
    expect(withSpecView(neutral(), plan('a forest')).display?.backdrop).toBe('forest');
    const flat = plan('a forest');
    flat.flavor.view = { value: '2d', source: 'kid', locked: false };
    expect(withSpecView(neutral(), flat).display?.backdrop).toBeUndefined();
  });

  it("copies the backdrop's models, texture and license into a launch", () => {
    const dir = mkdtempSync(join(tmpdir(), 'backdrop-'));
    temps.push(dir);
    attachBackdrop('castle', dir);
    const out = join(dir, 'public', 'models', 'kenney-castle');
    for (const file of ['tower-square.glb', 'wall.glb', 'Textures/colormap.png', 'License.txt'])
      expect(existsSync(join(out, file)), file).toBe(true);
  });

  it("copies the place's own scenery models even when no fixed backdrop is set", () => {
    // A game dressed from a picture has a picture backdrop, so `display.backdrop` is unset,
    // but the set dresser still gives it scenery models that must ship with the game.
    const root = mkdtempSync(join(tmpdir(), 'scenery-write-'));
    temps.push(root);
    const m = sideOn();
    const manifest: GameManifest = {
      ...m,
      display: {
        ...m.display,
        view: '3d',
        scenery: [
          { model: 'kenney-nature/tree-palm', size: 'large' },
          { model: 'kenney-nature/mushroom-red', size: 'medium' },
        ],
      },
    };
    delete manifest.display!.backdrop;
    const game = writeGame(manifest, undefined, { id: 'scenery', root });
    for (const model of ['tree-palm', 'mushroom-red'])
      expect(existsSync(join(game.dir, 'public/models/kenney-nature', `${model}.glb`)), model).toBe(
        true,
      );
  });
});
