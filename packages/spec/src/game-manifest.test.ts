import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GameManifestSchema,
  MANIFEST_VERSION,
  checkManifestReferences,
  formatManifestIssue,
  validateGameManifest,
  type GameManifest,
} from './game-manifest.js';

const examplesDir = join(import.meta.dirname, '..', 'examples');
const manifestsDir = join(examplesDir, 'manifests');
const manifestFiles = readdirSync(manifestsDir).filter((f) => f.endsWith('.json'));

function load(file: string): GameManifest {
  return JSON.parse(readFileSync(join(manifestsDir, file), 'utf8')) as GameManifest;
}

/** A fresh copy of the Dragon Star Dash manifest to break in tests. */
function dragon(): GameManifest {
  return load('dragon-star-dash.json');
}

/** Validates and returns the errors (fails the test if the manifest is valid). */
function errorsOf(input: unknown): string[] {
  const result = validateGameManifest(input);
  if (result.ok) throw new Error('expected the manifest to be invalid');
  return result.errors;
}

describe('example manifests', () => {
  it('has one manifest per example spec', () => {
    const specs = readdirSync(examplesDir).filter((f) => f.endsWith('.json'));
    expect(manifestFiles.sort()).toEqual(specs.sort());
  });

  it.each(manifestFiles)('%s is valid', (file) => {
    const result = validateGameManifest(load(file));
    if (!result.ok) throw new Error(result.errors.join('\n'));
    expect(result.value.manifestVersion).toBe(MANIFEST_VERSION);
  });
});

describe('shape errors', () => {
  it('rejects a different manifest version', () => {
    expect(errorsOf({ ...dragon(), manifestVersion: 2 })).toEqual([
      'manifestVersion: Must be 1, got number 2.',
    ]);
  });

  it('names unknown keys, suggests the closest one and lists the allowed keys', () => {
    const m = dragon() as unknown as Record<string, unknown>;
    m.entitys = m.entities;
    delete m.entities;
    const errors = errorsOf(m);
    expect(errors).toContain('entities: Missing required value (expected record).');
    const unknown = errors.find((e) => e.startsWith('(root): Unknown key "entitys"'));
    expect(unknown).toMatch(/Did you mean "entities"\?/);
    expect(unknown).toMatch(/Allowed keys: .*"scenes"/);
  });

  it('suggests the right behavior type for a typo', () => {
    const m = dragon();
    (m.entities.dragon!.behaviors[0] as { type: string }).type = 'flyng';
    const [error] = errorsOf(m);
    expect(error).toMatch(/^entities\.dragon\.behaviors\.0\.type: Unknown type "flyng"\./);
    expect(error).toMatch(/Did you mean "flying"\?/);
    expect(error).toMatch(/Expected one of: .*"platformer"/);
  });

  it('explains a missing discriminator', () => {
    const m = dragon();
    delete (m.scenes[0]!.spawns[0] as { place?: string }).place;
    expect(errorsOf(m)).toEqual([
      'scenes.0.spawns.0.place: Missing "place". Expected one of: "at", "scatter".',
    ]);
  });

  it('suggests the right enum value', () => {
    const m = dragon();
    (m.entities['storm-cloud']!.behaviors[0] as { effect: string }).effect = 'lose-lives';
    const [error] = errorsOf(m);
    expect(error).toMatch(/effect: Invalid value "lose-lives"\. Did you mean "lose-life"\?/);
  });

  it('does not allow file paths for assets', () => {
    const m = dragon() as unknown as { assets: Record<string, Record<string, unknown>> };
    m.assets.dragon!.path = 'art/dragon.png';
    const [error] = errorsOf(m);
    expect(error).toMatch(
      /^assets\.dragon: Unknown key "path"\. Allowed keys: "kind", "motion", "placeholder"\./,
    );
  });

  it('accepts the spec control schemes and rejects others', () => {
    const m = dragon();
    m.controls = 'tilt';
    expect(validateGameManifest(m).ok).toBe(true);
    (m as { controls: string }).controls = 'joystick';
    expect(errorsOf(m)[0]).toMatch(/^controls: Invalid value "joystick"\. Expected one of: "tap"/);
  });

  it('requires kebab-case ids', () => {
    const m = dragon();
    m.scenes[0]!.id = 'Night Sky';
    expect(errorsOf(m)[0]).toMatch(/^scenes\.0\.id: Invalid id "Night Sky"\. Ids are kebab-case/);
  });

  it('requires camelCase script names', () => {
    const m = dragon();
    m.hooks[0]!.script = 'sneeze-rainbow';
    expect(errorsOf(m)[0]).toMatch(/^hooks\.0\.script: Invalid script name "sneeze-rainbow"/);
  });

  it('skips reference checks until the shape is valid', () => {
    const m = dragon();
    m.player = 'nobody';
    m.title = '';
    const errors = errorsOf(m);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^title:/);
  });
});

describe('reference checks', () => {
  it('suggests the closest entity for an unknown reference', () => {
    const m = dragon();
    m.scenes[0]!.spawns[1]!.entity = 'strar';
    const errors = errorsOf(m);
    expect(errors).toContain(
      'scenes.0.spawns.1.entity: Unknown entity "strar". Did you mean "star"? Known entities: "dragon", "star", "storm-cloud", "star-spawner".',
    );
  });

  it('checks asset slots exist and have the right kind', () => {
    const m = dragon();
    m.entities.dragon!.asset = 'dragn';
    m.scenes[0]!.music = 'zap';
    m.scenes[0]!.background![0]!.slot = 'dragon';
    const errors = errorsOf(m);
    expect(errors).toContainEqual(
      expect.stringMatching(
        /^entities\.dragon\.asset: Unknown asset slot "dragn"\. Did you mean "dragon"\?/,
      ),
    );
    expect(errors).toContain(
      'scenes.0.music: Asset slot "zap" is a sfx slot, but this needs a music slot (music).',
    );
    expect(errors).toContain(
      'scenes.0.background.0.slot: Asset slot "dragon" is a hero slot, but this needs a background slot (background).',
    );
  });

  it('does not let an entity draw a sound slot', () => {
    const m = dragon();
    m.entities.star!.asset = 'star-chime';
    expect(errorsOf(m)).toEqual([
      'entities.star.asset: Asset slot "star-chime" is a sfx slot, but this needs an image slot (hero, enemy, collectible, hazard, terrain, background, ui).',
    ]);
  });

  it('requires the player to exist', () => {
    const m = dragon();
    m.player = 'dragn';
    expect(errorsOf(m)[0]).toMatch(/^player: Unknown entity "dragn"\. Did you mean "dragon"\?/);
  });

  it('requires exactly one movement behavior on the player only', () => {
    const none = dragon();
    none.entities.dragon!.behaviors = [];
    expect(errorsOf(none)).toContainEqual(
      expect.stringMatching(/^entities\.dragon\.behaviors: The player needs exactly one movement/),
    );

    const two = dragon();
    two.entities.dragon!.behaviors.push({ type: 'top-down' });
    expect(errorsOf(two)).toContainEqual(
      expect.stringMatching(
        /^entities\.dragon\.behaviors\.1: The player has more than one movement/,
      ),
    );

    const enemy = dragon();
    enemy.entities['storm-cloud']!.behaviors.push({ type: 'top-down' });
    expect(errorsOf(enemy)).toContainEqual(
      expect.stringMatching(
        /^entities\.storm-cloud\.behaviors\.2: Only the player \("dragon"\) can have a movement/,
      ),
    );
  });

  it('rejects duplicate behaviors', () => {
    const m = dragon();
    m.entities.star!.behaviors.push({ type: 'collectible' });
    expect(errorsOf(m)).toEqual([
      'entities.star.behaviors.1: Duplicate behavior "collectible". Each entity can have each behavior once.',
    ]);
  });

  it('requires lives for hazards that cost a life', () => {
    const m = dragon();
    delete m.rules.lives;
    expect(errorsOf(m)).toContainEqual(
      expect.stringMatching(
        /^entities\.storm-cloud\.behaviors\.0\.effect: This hazard costs a life/,
      ),
    );

    const instant = dragon();
    delete instant.rules.lives;
    instant.entities['storm-cloud']!.behaviors[0] = { type: 'hazard', effect: 'lose-game' };
    expect(validateGameManifest(instant).ok).toBe(true);
  });

  it('checks entities created by behaviors', () => {
    const m = dragon();
    m.entities['star-spawner']!.behaviors[0] = { type: 'spawner', entity: 'dragon', every: 1 };
    expect(errorsOf(m)).toContainEqual(
      expect.stringMatching(
        /^entities\.star-spawner\.behaviors\.0\.entity: The player can't be spawned/,
      ),
    );
  });

  it('requires the player exactly once per scene, placed at a point', () => {
    const twice = dragon();
    twice.scenes[0]!.spawns.push({ place: 'at', entity: 'dragon', x: 10, y: 10 });
    expect(errorsOf(twice)).toContainEqual(
      expect.stringMatching(/^scenes\.0\.spawns: Each scene must spawn the player .* 2 times\.$/),
    );

    const scattered = dragon();
    scattered.scenes[0]!.spawns[0] = { place: 'scatter', entity: 'dragon', count: 1 };
    const errors = errorsOf(scattered);
    expect(errors).toContain(
      'scenes.0.spawns.0.place: Spawn the player with "place": "at", not "scatter".',
    );
    expect(errors).toContainEqual(expect.stringMatching(/spawns it 0 times\.$/));
  });

  it('keeps spawns inside the scene', () => {
    const m = dragon();
    m.scenes[0]!.spawns[2] = { place: 'at', entity: 'storm-cloud', x: 900, y: 400 };
    m.scenes[0]!.spawns[1] = {
      place: 'scatter',
      entity: 'star',
      count: 3,
      area: { x: 600, y: 0, width: 200, height: 100 },
    };
    expect(errorsOf(m)).toEqual([
      'scenes.0.spawns.1.area: Area goes outside the scene (720 x 1280).',
      'scenes.0.spawns.2: Spawn point (900, 400) is outside the scene (720 x 1280).',
    ]);
  });

  it('requires a camera for scenes bigger than the screen', () => {
    const m = dragon();
    m.scenes[0]!.size = { width: 3000, height: 1280 };
    expect(errorsOf(m)).toEqual([
      'scenes.0.size: Scene "night-sky" (3000 x 1280) is bigger than the screen (720 x 1280) but has no camera, so part of it can never be seen. Add "camera": { "follow": "dragon" }.',
    ]);
  });

  it('uses the scene size for bigger, scrolling scenes', () => {
    const m = dragon();
    m.scenes[0]!.camera = { follow: 'dragon' };
    m.scenes[0]!.size = { width: 3000, height: 1280 };
    m.scenes[0]!.spawns[2] = { place: 'at', entity: 'storm-cloud', x: 2500, y: 400 };
    expect(validateGameManifest(m).ok).toBe(true);
  });

  it('rejects duplicate scene ids', () => {
    const m = dragon();
    m.scenes.push(structuredClone(m.scenes[0]!));
    expect(errorsOf(m)).toEqual([
      'scenes.1.id: Duplicate scene id "night-sky". Scene ids must be unique.',
    ]);
  });

  it('requires the camera to follow something in the scene', () => {
    const m = dragon();
    m.scenes[0]!.camera = { follow: 'star-spawner' };
    m.scenes[0]!.spawns.pop();
    expect(errorsOf(m)).toEqual([
      'scenes.0.camera.follow: The camera follows "star-spawner", but this scene doesn\'t spawn it.',
    ]);
  });

  it('requires a collect target to be a collectible', () => {
    const m = dragon();
    m.rules.win = { type: 'collect', entity: 'storm-cloud', count: 3 };
    expect(errorsOf(m)).toEqual([
      'rules.win.entity: To win by collecting "storm-cloud", that entity needs a "collectible" behavior.',
    ]);
  });

  it('flags scenes that can never be won', () => {
    const m = dragon();
    // Stars come from the scatter spawn and the spawner. Remove both.
    m.scenes[0]!.spawns = m.scenes[0]!.spawns.filter(
      (s) => s.entity !== 'star' && s.entity !== 'star-spawner',
    );
    expect(errorsOf(m)).toEqual([
      'rules.win.entity: Scene "night-sky" can never be won: it has no "star". Spawn it in the scene or add a spawner for it.',
    ]);
  });

  it('counts entities created by spawners as present', () => {
    const m = dragon();
    m.scenes[0]!.spawns = m.scenes[0]!.spawns.filter((s) => s.entity !== 'star');
    expect(validateGameManifest(m).ok).toBe(true);
  });

  it('lets a scene override the win rule', () => {
    const m = dragon();
    m.scenes[0]!.win = { type: 'reach-goal', entity: 'moon' };
    expect(errorsOf(m)[0]).toMatch(/^scenes\.0\.win\.entity: Unknown entity "moon"/);

    m.scenes[0]!.win = { type: 'score', points: 20 };
    expect(validateGameManifest(m).ok).toBe(true);
  });

  it('accepts a just-play win (no winning) but not with a time limit', () => {
    const m = dragon();
    m.rules.win = { type: 'just-play' };
    delete m.rules.timeLimit;
    expect(validateGameManifest(m).ok).toBe(true);
    m.rules.timeLimit = 60;
    expect(errorsOf(m)).toContainEqual(expect.stringMatching(/^rules\.timeLimit: .*"just-play"/));
    m.rules.win = { type: 'score', points: 20 };
    m.scenes[0]!.win = { type: 'just-play' };
    expect(errorsOf(m)).toContainEqual(expect.stringMatching(/^scenes\.0\.win: "just-play"/));
  });

  it('rejects a time limit with a survive win', () => {
    const m = load('cat-vs-broccoli.json');
    m.rules.timeLimit = 60;
    expect(errorsOf(m)).toContainEqual(
      expect.stringMatching(/^rules\.timeLimit: "timeLimit" loses/),
    );
  });

  it('checks hooks', () => {
    const m = dragon();
    m.hooks = [
      { on: 'start', script: 'hello', scene: 'night-skyy' },
      { on: 'collide', script: 'bump', a: 'dragon', b: 'cloud' },
      { on: 'collect', script: 'grab', entity: 'storm-cloud' },
    ];
    const errors = errorsOf(m);
    expect(errors).toEqual([
      'hooks.0.scene: Unknown scene "night-skyy". Did you mean "night-sky"? Known scenes: "night-sky".',
      expect.stringMatching(/^hooks\.1\.b: Unknown entity "cloud"\./),
      'hooks.2.entity: "storm-cloud" can\'t be collected: it needs a "collectible" or "power-up" behavior.',
    ]);
  });

  it('requires lives for life-lost hooks and extra-life power-ups', () => {
    const m = load('jelly-jump.json');
    m.hooks.push({ on: 'life-lost', script: 'wobble' });
    m.entities['spring-candy']!.behaviors[0] = { type: 'power-up', effect: 'extra-life' };
    expect(errorsOf(m)).toEqual([
      'entities.spring-candy.behaviors.0.effect: "extra-life" needs lives. Set "rules.lives" or pick another effect.',
      'hooks.0: "life-lost" never fires because the game has no lives. Set "rules.lives" or remove this hook.',
    ]);
  });

  it('is part of GameManifestSchema, so parse() enforces it too', () => {
    const m = dragon();
    m.player = 'nobody';
    expect(GameManifestSchema.safeParse(m).success).toBe(false);
  });

  it('can be run on its own and formatted', () => {
    const m = dragon();
    m.player = 'nobody';
    const issues = checkManifestReferences(m);
    expect(issues.map(formatManifestIssue)[0]).toMatch(/^player: Unknown entity "nobody"/);
  });
});
