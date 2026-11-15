import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import {
  attachModels,
  loadLibrary,
  MODEL_PACKS_DIR,
  pickModels,
  libraryWords,
  withSpecView,
  wordsOf,
} from './models.js';

const reference = (game: string): GameManifest =>
  GameManifestSchema.parse(
    JSON.parse(readFileSync(join(repoRoot, 'games/reference', game, 'src/manifest.json'), 'utf8')),
  );
const library = loadLibrary();
const temps: string[] = [];
afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

/** A manifest with the given slots, each used by an entity of the same name. */
function withSlots(slots: Record<string, GameManifest['assets'][string]['kind']>): GameManifest {
  const manifest = reference('fox-forest');
  manifest.assets = Object.fromEntries(Object.entries(slots).map(([id, kind]) => [id, { kind }]));
  manifest.entities = Object.fromEntries(
    Object.keys(slots).map((id) => [id, { asset: id, behaviors: [] }]),
  );
  return manifest;
}

describe('3D model picks', () => {
  it('splits names into singular words', () => {
    expect(wordsOf('gold-coins')).toEqual(['gold', 'coin']);
    expect(wordsOf('Lava_Knight')).toEqual(['lava', 'knight']);
  });

  it('matches slots by kind and name across packs', () => {
    expect(pickModels(reference('fox-forest'), library)).toEqual({
      fox: 'kenney-cube-pets/animal-fox',
      slime: 'kenney-platformer-3d/character-oodi',
      coin: 'kenney-platformer-3d/coin-gold',
      flag: 'kenney-platformer-3d/flag',
      dirt: 'kenney-platformer-3d/block-grass',
      branch: 'kenney-platformer-3d/platform',
    });
    expect(pickModels(reference('cat-vs-broccoli'), library)).toMatchObject({
      cat: 'kenney-cube-pets/animal-cat',
      broccoli: 'kenney-platformer-3d/character-oozi',
    });
    // A fish snack is something to collect, not a creature: no animal for it.
    expect(pickModels(reference('cat-vs-broccoli'), library)['fish-snack']).toBeUndefined();
  });

  it('gives people, animals, castles and space things the right models', () => {
    expect(
      pickModels(
        withSlots({
          knight: 'hero',
          'castle-wall': 'terrain',
          banner: 'collectible',
          zombie: 'enemy',
          carrot: 'collectible',
          campfire: 'hazard',
        }),
        library,
      ),
    ).toEqual({
      knight: 'kenney-characters/character-boy',
      'castle-wall': 'kenney-castle/wall',
      banner: 'kenney-castle/flag-banner-long',
      zombie: 'kenney-characters/character-zombie-boy',
      carrot: 'kenney-nature/crop-carrot',
      campfire: 'kenney-nature/campfire-logs',
    });
    expect(
      pickModels(
        withSlots({ astronaut: 'hero', meteor: 'hazard', crystal: 'collectible', moon: 'terrain' }),
        library,
      ),
    ).toEqual({
      astronaut: 'kenney-space/astronaut-a',
      meteor: 'kenney-space/meteor',
      crystal: 'kenney-space/rock-crystals',
      moon: 'kenney-space/terrain',
    });
  });

  it('the last word of a name is the thing itself', () => {
    expect(
      pickModels(
        withSlots({ 'ninja-cat': 'hero', 'barking-dog': 'enemy', 'gold-fish': 'collectible' }),
        library,
      ),
    ).toMatchObject({
      'ninja-cat': 'kenney-cube-pets/animal-cat',
      'barking-dog': 'kenney-cube-pets/animal-dog',
    });
    expect(pickModels(withSlots({ 'lava-knight': 'hero' }), library)).toEqual({
      'lava-knight': 'kenney-characters/character-boy',
    });
  });

  it('never guesses: things with no matching model keep their placeholder shape', () => {
    // A person for a dinosaur would be worse than a green shape (and the coder can't fix it).
    expect(
      pickModels(
        withSlots({ dinosaur: 'hero', lava: 'hazard', key: 'collectible', stone: 'terrain' }),
        library,
      ),
    ).toEqual({
      key: 'kenney-platformer-3d/key',
      stone: 'kenney-platformer-3d/brick',
    });
  });

  it('matches characters filed as ui slots by what they do', () => {
    const manifest = withSlots({ mouse: 'ui', 'mouse-ear': 'ui', cat: 'ui', table: 'terrain' });
    manifest.player = 'mouse';
    manifest.entities.mouse!.behaviors = [{ type: 'tap-to-move' }];
    manifest.entities.cat!.behaviors = [{ type: 'chase' }];
    expect(pickModels(manifest, library)).toEqual({
      cat: 'kenney-cube-pets/animal-cat',
      table: 'kenney-platformer-3d/crate',
    });
  });

  it('never gives the hero and an enemy the same character', () => {
    const picks = pickModels(withSlots({ cat: 'hero', 'cat-enemy': 'enemy' }), library);
    expect(picks.cat).toBe('kenney-cube-pets/animal-cat');
    expect(picks['cat-enemy']).not.toBe(picks.cat);
  });

  it('every catalog model and shared file exists', () => {
    for (const { id, catalog } of library.packs) {
      for (const model of catalog.models)
        expect(existsSync(join(MODEL_PACKS_DIR, id, 'models', `${model.id}.glb`)), model.id).toBe(
          true,
        );
      for (const file of catalog.shared)
        expect(existsSync(join(MODEL_PACKS_DIR, id, file)), `${id}/${file}`).toBe(true);
    }
  });

  it('copies each pack into its own folder with its texture and license', () => {
    const dir = mkdtempSync(join(tmpdir(), 'models-'));
    temps.push(dir);
    const pack = attachModels(reference('fox-forest'), dir);
    expect(pack.fox).toBe('models/kenney-cube-pets/animal-fox.glb');
    expect(pack.coin).toBe('models/kenney-platformer-3d/coin-gold.glb');
    for (const file of [
      'kenney-cube-pets/animal-fox.glb',
      'kenney-cube-pets/Textures/colormap.png',
      'kenney-cube-pets/License.txt',
      'kenney-platformer-3d/coin-gold.glb',
      'kenney-platformer-3d/Textures/colormap.png',
    ])
      expect(existsSync(join(dir, 'public/models', file)), file).toBe(true);
  });

  it('draws the game the way the plan says', () => {
    const manifest = reference('fox-forest');
    const spec = { flavor: { view: { value: '3d', source: 'assumed', locked: false } } };
    const drawn = withSpecView(manifest, spec as Parameters<typeof withSpecView>[1]);
    expect(drawn.display).toMatchObject({ view: '3d', backgroundColor: '#1e3a2f' });
    expect(withSpecView(manifest, undefined)).toBe(manifest);
  });

  it('sets the from-above camera when the kid wants to see the game from above', () => {
    const manifest = reference('cat-vs-broccoli');
    const spec = (camera: string) =>
      ({
        flavor: {
          view: { value: '3d', source: 'kid', locked: false },
          camera: { value: camera, source: 'kid', locked: false },
        },
      }) as unknown as Parameters<typeof withSpecView>[1];
    expect(withSpecView(manifest, spec('above')).display).toMatchObject({
      view: '3d',
      camera: 'above',
    });
    expect(withSpecView(manifest, spec('behind')).display?.camera).toBeUndefined();
  });

  it('a colour alone never picks a model', () => {
    const picks = pickModels(
      withSlots({ 'green-dragon': 'hero', 'purple-alien': 'enemy' }),
      library,
    );
    expect(picks['green-dragon']).toBeUndefined();
    expect(picks['purple-alien']).toBeDefined();
  });

  it('lists the words the library knows, without colours', () => {
    const words = libraryWords(library);
    expect(words).toContain('cat');
    expect(words).toContain('astronaut');
    expect(words).not.toContain('green');
    expect(words).not.toContain('dragon');
  });
});
