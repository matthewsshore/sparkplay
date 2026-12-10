import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import {
  attachModels,
  generatedModels,
  groundFor,
  pickMood,
  withDesignLook,
  withLandscape,
  isTheThing,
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
    // Not plurals: these keep their last letter.
    expect(wordsOf('cactus octopus iris glass')).toEqual(['cactus', 'octopus', 'iris', 'glass']);
  });

  it('dresses a decoration with any model but a character (a barrel, a pumpkin, a banner)', () => {
    const picks = pickModels(
      withSlots({ barrel: 'terrain', pumpkin: 'terrain', banner: 'terrain', goldfish: 'terrain' }),
      library,
    );
    expect(picks).toMatchObject({
      barrel: 'kenney-space/barrel',
      pumpkin: 'kenney-nature/crop-pumpkin',
      banner: 'kenney-castle/flag-banner-long',
    });
    // A creature isn't a decoration.
    expect(picks.goldfish).toBeUndefined();
  });

  it('answers to what a model is: its own name, not only its tags (camel-desert, 2026-12-10)', () => {
    expect(
      pickModels(
        withSlots({
          cactus: 'hazard',
          'palm-tree': 'terrain',
          'dry-log': 'terrain',
          rock: 'terrain',
          'pine-tree': 'terrain',
        }),
        library,
      ),
    ).toMatchObject({
      // "cactus" became "cactu" on the slot side only, so it never matched.
      cactus: 'kenney-nature/cactus-tall',
      // Kenney's palm is tagged "palm beach island jungle": its name says it's a tree.
      'palm-tree': 'kenney-nature/tree-palm',
      // The log, not the platform that only lists "log" among its tags.
      'dry-log': 'kenney-nature/log',
      // A rock, not a cliff block that also is one.
      rock: 'kenney-nature/rock-large-a',
      'pine-tree': 'kenney-nature/tree-pine-default-a',
    });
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
      // A table, not a crate (its name says so).
      table: 'kenney-space-station/table-display-planet',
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

  it("puts models made from the kid's ideas in the game: the hero first, then by their words", () => {
    const dir = mkdtempSync(join(tmpdir(), 'models-'));
    temps.push(dir);
    const file = (name: string) => {
      const f = join(dir, `${name}.glb`);
      writeFileSync(f, name);
      return f;
    };
    const manifest = withSlots({ fox: 'hero', 'candy-dragon': 'enemy', coin: 'collectible' });
    manifest.player = 'fox';
    const pack = attachModels(manifest, join(dir, 'game'), undefined, [
      { id: 'kid-hero', file: file('hero'), kinds: ['hero'], words: ['mermaid'], player: true },
      { id: 'kid-dragon', file: file('dragon'), kinds: ['enemy'], words: ['candy', 'dragon'] },
    ]);
    // The player gets the kid's hero even though its slot says "fox".
    expect(pack.fox).toBe('models/made/kid-hero.glb');
    // The made danger beats the library's dragon on its words; the coin still comes from a pack.
    expect(pack['candy-dragon']).toBe('models/made/kid-dragon.glb');
    expect(pack.coin).toBe('models/kenney-platformer-3d/coin-gold.glb');
    expect(readFileSync(join(dir, 'game/public/models/made/kid-hero.glb'), 'utf8')).toBe('hero');
    expect(readFileSync(join(dir, 'game/public/models/made/kid-dragon.glb'), 'utf8')).toBe(
      'dragon',
    );
  });

  it("matches a world's made things only to slots that name them (one shared word isn't enough)", () => {
    const dir = mkdtempSync(join(tmpdir(), 'models-'));
    temps.push(dir);
    const file = (name: string) => {
      const f = join(dir, `${name}.glb`);
      writeFileSync(f, name);
      return f;
    };
    // The rehearsal's candy island: every slot says "candy".
    const manifest = withSlots({
      robot: 'hero',
      candy: 'collectible',
      'rock-candy': 'terrain',
      'candy-cane-gate': 'terrain',
      'lollipop-tree': 'terrain',
    });
    manifest.player = 'robot';
    const thing = (id: string, words: string[]) => ({
      id,
      file: file(id),
      kinds: ['terrain' as const, 'hazard' as const, 'enemy' as const, 'collectible' as const],
      words,
    });
    const pack = attachModels(
      manifest,
      join(dir, 'game'),
      undefined,
      [thing('arch', ['candy', 'cane', 'arch']), thing('tree', ['lollipop', 'tree'])],
      join(dir, 'no-generated'),
    );
    expect(pack.candy).not.toBe('models/made/arch.glb');
    expect(pack['rock-candy']).not.toBe('models/made/arch.glb');
    expect(pack['candy-cane-gate']).toBe('models/made/arch.glb');
    expect(pack['lollipop-tree']).toBe('models/made/tree.glb');
  });

  it("gets the generated models Pixel's cards show (a unicorn pet is a unicorn)", () => {
    const dir = mkdtempSync(join(tmpdir(), 'models-'));
    temps.push(dir);
    const generated = join(dir, 'generated');
    mkdirSync(generated);
    for (const name of ['unicorn', 'big-wave']) writeFileSync(join(generated, `${name}.glb`), name);
    const manifest = withSlots({ fox: 'hero', unicorn: 'hero', wave: 'hazard' });
    manifest.player = 'fox';
    const pack = attachModels(manifest, join(dir, 'game'), undefined, [], generated);
    expect(pack.unicorn).toBe('models/made/generated-unicorn.glb');
    expect(pack.wave).toBe('models/made/generated-big-wave.glb');
    expect(pack.fox).toBe('models/kenney-cube-pets/animal-fox.glb');
    expect(readFileSync(join(dir, 'game/public/models/made/generated-unicorn.glb'), 'utf8')).toBe(
      'unicorn',
    );
    // The repo's own generated models are found by default.
    expect(generatedModels().map((m) => m.id)).toContain('generated-unicorn');
  });

  it('makes 3D walk-around games landscape, keeping the level and following the hero', () => {
    const base = reference('cat-vs-broccoli');
    const walk = { ...base, display: { ...base.display, view: '3d' as const } };
    const wide = withLandscape(walk);
    expect(wide.display).toMatchObject({ width: 1280, height: 720, view: '3d' });
    // The level keeps the size it was written for, and the camera follows the hero.
    expect(wide.scenes[0]!.size).toEqual({ width: 720, height: 1280 });
    expect(wide.scenes[0]!.camera).toEqual({ follow: base.player });
    expect(GameManifestSchema.safeParse(wide).success).toBe(true);
    // Already landscape, 2D or side-on: unchanged.
    expect(withLandscape(wide)).toBe(wide);
    expect(withLandscape(base)).toBe(base);
    const side = reference('meadow-3d');
    expect(withLandscape(side)).toBe(side);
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

  it('ground with a generic name gets the kit piece that fits the place', () => {
    const level = (display: GameManifest['display'], walk = false) => {
      const m = withSlots({ ground: 'terrain', wall: 'terrain', 'ice-floor': 'terrain' });
      m.display = display;
      if (walk) m.entities.fox = { asset: 'ground', behaviors: [{ type: 'top-down', speed: 200 }] };
      m.player = walk ? 'fox' : m.player;
      return m;
    };
    // Side view: snow blocks in the snow, bricks in a castle, grass in a forest.
    expect(pickModels(level({ view: '3d', backdrop: 'snow' }), library)).toMatchObject({
      ground: 'kenney-platformer-3d/block-snow',
      'ice-floor': 'kenney-platformer-3d/block-snow',
    });
    expect(pickModels(level({ view: '3d', backdrop: 'castle' }), library).ground).toBe(
      'kenney-platformer-3d/brick',
    );
    expect(pickModels(level({ view: '3d', backdrop: 'forest' }), library).ground).toBe(
      'kenney-platformer-3d/block-grass',
    );
    // An unsure place (the "sky" backdrop by default) gets plain grass, not clouds.
    expect(groundFor(level({ view: '3d', backdrop: 'sky' }))).toBe(
      'kenney-platformer-3d/block-grass',
    );
    // Walk-around games: walls are hedges in a forest and station walls on a space station.
    const nowhere = level({ view: '3d' }, true);
    nowhere.title = 'My Game';
    for (const scene of nowhere.scenes) scene.id = 'level-one';
    for (const scene of nowhere.scenes) delete scene.background;
    expect(groundFor(nowhere)).toBeUndefined();
    const forestWalk = level({ view: '3d' }, true);
    forestWalk.scenes[0]!.id = 'forest-maze';
    expect(pickModels(forestWalk, library).wall).toBe('kenney-nature/plant-bush-large');
    expect(pickModels(level({ view: '3d', theme: 'space-station' }, true), library).wall).toBe(
      'kenney-space-station/wall',
    );
    // A city's sky isn't a cloud world: its streets are stone.
    const city = withSlots({ street: 'terrain', ground: 'terrain' });
    city.title = 'Rooftop Ninja Cat';
    for (const scene of city.scenes) scene.id = 'city-sky';
    city.display = { view: '3d' };
    expect(pickModels(city, library)).toEqual({
      street: 'kenney-platformer-3d/brick',
      ground: 'kenney-platformer-3d/block-grass',
    });
    // Scenery filed as terrain that isn't named as ground is never a wall: a pumpkin is a
    // pumpkin, and a pond with no model keeps its shape.
    const props = withSlots({ pumpkin: 'terrain', pond: 'terrain' });
    props.display = { view: '3d', backdrop: 'castle' };
    expect(pickModels(props, library)).toEqual({ pumpkin: 'kenney-nature/crop-pumpkin' });
  });

  it('picks a mood from the place first, then the story; bright by default', () => {
    const m = reference('fox-forest');
    m.title = 'Fox Run';
    for (const scene of m.scenes) scene.id = 'level-one';
    const spec = (setting: string, title = 'A game') =>
      ({
        flavor: { setting: { value: setting }, title: { value: title } },
        core: {},
      }) as unknown as Parameters<typeof pickMood>[1];
    expect(pickMood(m, spec('a haunted house at night'))).toBe('spooky');
    expect(pickMood(m, spec('outer space with planets'))).toBe('space');
    expect(pickMood(m, spec('a big castle'))).toBe('adventure');
    expect(pickMood(m, spec('a cozy kitchen'))).toBe('cozy');
    expect(pickMood(m, spec('under the sea'))).toBe('calm');
    expect(pickMood(m, spec('a sunny meadow'))).toBe('bright');
    // The place wins over the story.
    expect(pickMood(m, spec('a haunted castle', 'Space Quest'))).toBe('spooky');
    // A 3D game gets its mood set; a 2D one doesn't.
    const three = withSpecView({ ...m, display: { view: '3d' } }, spec('a cozy kitchen'));
    expect(three.display?.mood).toBe('cozy');
    expect(
      withSpecView({ ...m, display: {} }, spec('a cozy kitchen')).display?.mood,
    ).toBeUndefined();
    // The Director's mood wins over the words.
    const design = { look: { view: '3d', camera: 'behind', mood: 'spooky', ground: 'grass' } };
    expect(withDesignLook(three, design as never).display?.mood).toBe('spooky');
  });
});

describe('the thing itself or a stand-in', () => {
  const library = loadLibrary();
  it("is the thing when the model's own name says it, not when only a tag does", () => {
    expect(isTheThing('palm-tree', 'kenney-nature/tree-palm', library)).toBe(true);
    expect(isTheThing('bush', 'kenney-nature/plant-bush-large', library)).toBe(true);
    expect(isTheThing('sunflower', 'kenney-nature/flower-yellow-a', library)).toBe(true);
    expect(isTheThing('crate', 'kenney-platformer-3d/crate', library)).toBe(true);
    expect(isTheThing('made-thing', 'made/whatever', library)).toBe(true);
    // The crate is tagged for a dresser; a pile of toy blocks isn't a bush.
    expect(isTheThing('dresser', 'kenney-platformer-3d/crate', library)).toBe(false);
    expect(isTheThing('toy-block-pile', 'kenney-nature/plant-bush-large', library)).toBe(false);
    expect(isTheThing('yellow-thing', 'kenney-nature/flower-yellow-a', library)).toBe(false);
  });
});
