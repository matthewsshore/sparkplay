/**
 * The Game Manifest: what the coder agent writes and the SDK runtime loads.
 *
 * A game is a manifest plus a few small scripts:
 * - `assets`: named asset slots (never file paths), so asset packs can be swapped.
 * - `entities`: templates built from an asset slot and SDK behaviors.
 * - `rules`: lives, time limit and the win condition.
 * - `scenes`: the levels, played in order, each with its spawns.
 * - `hooks`: when to call the game's custom script functions.
 *
 * {@link GameManifestSchema} checks both the shape and the cross-references (every id that is
 * used must exist and be the right kind). Use {@link validateGameManifest} to get errors that
 * an AI agent can read and fix.
 */
import { z } from 'zod';
import {
  formatPath,
  quoteList,
  suggestion,
  validateWith,
  type ValidationResult,
} from './errors.js';
import { ControlSchemeSchema, GAME_LOOKS, PowerUpEffectSchema } from './game-spec.js';

/** Current Game Manifest schema version. Bump on breaking changes and add a migration. */
export const MANIFEST_VERSION = 1;

// ---------- Primitives ----------

/** Largest world size in pixels (a scrolling level can be bigger than the screen). */
export const WORLD_MAX = 20_000;
/**
 * How big a scene with endless ground can be (`ground.endless`): far too big to walk across (about
 * half an hour to any edge), so to a kid the world never ends. Only ground made from a recipe can
 * be this big; every other scene stays within WORLD_MAX.
 */
export const ENDLESS_SIZE = 400_000;
/** Largest screen size in pixels; matches the SDK's `createGame` limit. */
export const DISPLAY_MAX = 4096;

/** Ids for asset slots, entities and scenes: kebab-case, e.g. `storm-cloud`. */
export const IdSchema = z
  .string()
  .max(40)
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, {
    error: (issue) =>
      `Invalid id ${JSON.stringify(issue.input)}. Ids are kebab-case: lowercase letters and digits with single dashes, starting with a letter (e.g. "storm-cloud").`,
  });

/** Script function names: camelCase, e.g. `sneezeRainbow`. */
export const ScriptNameSchema = z
  .string()
  .max(40)
  .regex(/^[a-z][a-zA-Z0-9]*$/, {
    error: (issue) =>
      `Invalid script name ${JSON.stringify(issue.input)}. Script names are camelCase function names (e.g. "sneezeRainbow").`,
  });

const ColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, {
  error: (issue) => `Invalid color ${JSON.stringify(issue.input)}. Use "#rrggbb", e.g. "#ffcc00".`,
});

/** Pixels per second. */
const speed = () => z.number().min(0).max(5000);
/** Pixels per second squared. */
const gravity = () => z.number().min(0).max(5000);
/** Seconds of game time (SDK clock). */
const seconds = () => z.number().positive().max(600);
const coord = () => z.number().min(0).max(ENDLESS_SIZE);

export const SizeSchema = z.strictObject({
  width: z.number().min(1).max(DISPLAY_MAX),
  height: z.number().min(1).max(DISPLAY_MAX),
});

export const WorldSizeSchema = z.strictObject({
  width: z.number().min(1).max(ENDLESS_SIZE),
  height: z.number().min(1).max(ENDLESS_SIZE),
});

/** A rectangle in world pixels; `x`, `y` is the top-left corner. */
export const AreaSchema = z.strictObject({
  x: coord(),
  y: coord(),
  width: z.number().min(1).max(WORLD_MAX),
  height: z.number().min(1).max(WORLD_MAX),
});
export type Area = z.infer<typeof AreaSchema>;

export const VelocitySchema = z.strictObject({
  x: z.number().min(-5000).max(5000),
  y: z.number().min(-5000).max(5000),
});

// ---------- Asset slots ----------

/** Slot kinds that hold an image. */
export const IMAGE_SLOT_KINDS = [
  'hero',
  'enemy',
  'collectible',
  'hazard',
  /** Ground, walls and platforms. */
  'terrain',
  'background',
  'ui',
] as const;
/** Slot kinds that hold a sound. */
export const AUDIO_SLOT_KINDS = ['sfx', 'music'] as const;

export const PlaceholderShapeSchema = z.enum(['rect', 'circle', 'triangle', 'star', 'diamond']);

/**
 * How a model with no animations of its own moves in a 3D game, in code: hops along, floats and
 * bobs, slithers, or rolls on its wheels. For what can't be rigged (a toaster, a snail, a car).
 */
export const MOTIONS = ['hop', 'bob', 'slither', 'roll'] as const;
export const MotionSchema = z.enum(MOTIONS);
export type Motion = z.infer<typeof MotionSchema>;

export const ImageSlotSchema = z.strictObject({
  kind: z.enum(IMAGE_SLOT_KINDS),
  /** Moves the slot's model in code when it has no animations (3D games; drawing only). */
  motion: MotionSchema.optional(),
  /** Colored shape drawn until real art fills the slot. The SDK picks one if omitted. */
  placeholder: z.strictObject({ shape: PlaceholderShapeSchema, color: ColorSchema }).optional(),
});

export const AudioSlotSchema = z.strictObject({ kind: z.enum(AUDIO_SLOT_KINDS) });

/** A named place for art or sound. The asset pipeline fills it; games never use file paths. */
export const AssetSlotSchema = z.discriminatedUnion('kind', [ImageSlotSchema, AudioSlotSchema]);
export type AssetSlot = z.infer<typeof AssetSlotSchema>;
export type AssetSlotKind = AssetSlot['kind'];

// ---------- Behaviors (one per SDK block) ----------

/** Player movement blocks. Only the player entity may have one, and it must have exactly one. */
export const MOVEMENT_BEHAVIORS = [
  'flying',
  'platformer',
  'top-down',
  'auto-runner',
  'tap-to-move',
] as const;

const FlyingSchema = z.strictObject({
  type: z.literal('flying'),
  /** Upward speed given by each tap (flap). */
  flapStrength: speed().optional(),
  gravity: gravity().optional(),
  /** Sideways speed when steering. */
  speed: speed().optional(),
});

const PlatformerSchema = z.strictObject({
  type: z.literal('platformer'),
  speed: speed().optional(),
  jumpStrength: speed().optional(),
  gravity: gravity().optional(),
  doubleJump: z.boolean().optional(),
});

const TopDownSchema = z.strictObject({ type: z.literal('top-down'), speed: speed().optional() });

const AutoRunnerSchema = z.strictObject({
  type: z.literal('auto-runner'),
  speed: speed().optional(),
  jumpStrength: speed().optional(),
  gravity: gravity().optional(),
});

const TapToMoveSchema = z.strictObject({
  type: z.literal('tap-to-move'),
  speed: speed().optional(),
});

/** The player picks it up on touch. */
const CollectibleSchema = z.strictObject({
  type: z.literal('collectible'),
  /** Score added when collected. */
  points: z.int().min(0).max(1000).optional(),
  /** `sfx` slot played when collected. */
  sfx: IdSchema.optional(),
});

/** Hurts the player on touch. */
const HazardSchema = z.strictObject({
  type: z.literal('hazard'),
  /** `lose-life` (default, needs `rules.lives`) or `lose-game` (instant loss). */
  effect: z.enum(['lose-life', 'lose-game']).optional(),
  /** `sfx` slot played on hit. */
  sfx: IdSchema.optional(),
});

/** A wall or platform that blocks movement. */
const SolidSchema = z.strictObject({
  type: z.literal('solid'),
  /** Platforms you can jump up through and land on. */
  oneWay: z.boolean().optional(),
});

/** Moves back and forth from where it spawned. */
const PatrolSchema = z.strictObject({
  type: z.literal('patrol'),
  axis: z.enum(['x', 'y']).optional(),
  distance: z.number().min(1).max(WORLD_MAX),
  speed: speed().optional(),
});

/** Moves toward the player. */
const ChaseSchema = z.strictObject({
  type: z.literal('chase'),
  speed: speed().optional(),
  /** Only chases while the player is this close (pixels). Always chases if omitted. */
  range: z.number().min(1).max(WORLD_MAX).optional(),
});

/**
 * Goes along with the player: a pet or a friend. It keeps `distance` pixels behind the player
 * (on the same floor in side-on games), never blocks or hurts, and hops back beside the player
 * if it falls far behind. Several followers walk in a line.
 */
const FollowSchema = z.strictObject({
  type: z.literal('follow'),
  /** How far behind the player (or the follower ahead of it) it stays. */
  distance: z.number().min(10).max(1000).optional(),
  /** Its top speed. It always speeds up to keep up with the player. */
  speed: speed().optional(),
});

/** Fires projectile entities. */
const ShootSchema = z.strictObject({
  type: z.literal('shoot'),
  /** Entity to fire (usually a hazard). */
  projectile: IdSchema,
  every: seconds(),
  speed: speed().optional(),
  aim: z.enum(['player', 'left', 'right', 'up', 'down']).optional(),
});

/** Keeps creating copies of an entity. */
const SpawnerSchema = z.strictObject({
  type: z.literal('spawner'),
  entity: IdSchema,
  every: seconds(),
  /** Most copies alive at once. */
  max: z.int().min(1).max(100).optional(),
  /** Where copies appear (random, seeded). Defaults to the spawner's position. */
  area: AreaSchema.optional(),
  /**
   * Copies appear around the player instead: between `min` and `max` pixels away, mostly the
   * way it's heading, only where there is ground; copies left far behind are cleared. Keeps
   * something to find ahead in a big world.
   */
  around: z
    .strictObject({
      min: z.number().min(0).max(4000),
      max: z.number().min(50).max(6000),
    })
    .refine((a) => a.max > a.min, { message: 'around.max must be more than around.min' })
    .optional(),
  /** Starting velocity of each copy. */
  velocity: VelocitySchema.optional(),
});

/** Sends groups of an entity, one wave after another. */
const WavesSchema = z.strictObject({
  type: z.literal('waves'),
  entity: IdSchema,
  waves: z
    .array(
      z.strictObject({
        count: z.int().min(1).max(50),
        /** Seconds between copies within the wave. */
        every: seconds().optional(),
      }),
    )
    .min(1)
    .max(20),
  /** Seconds between waves. */
  pause: seconds().optional(),
  area: AreaSchema.optional(),
  /** After the last wave, start again from the first. */
  repeat: z.boolean().optional(),
});

/** Gives the player an effect when collected. */
const PowerUpSchema = z.strictObject({
  type: z.literal('power-up'),
  effect: PowerUpEffectSchema,
  /** How long the effect lasts. Not used by `extra-life`. */
  seconds: seconds().optional(),
  sfx: IdSchema.optional(),
});

/** Can be defeated by the player: stomped (landed on from above) and/or hit by a blaster shot. */
const DefeatableSchema = z.strictObject({
  type: z.literal('defeatable'),
  /** How it can be defeated. Default: both. */
  by: z
    .array(z.enum(['stomp', 'shot']))
    .min(1)
    .max(2)
    .optional(),
  /** Score added when defeated (default 1). */
  points: z.int().min(0).max(1000).optional(),
  sfx: IdSchema.optional(),
});

/** Player only: fires `projectile` on its own every `every` seconds. Shots defeat `defeatable` enemies. */
const BlasterSchema = z.strictObject({
  type: z.literal('blaster'),
  projectile: IdSchema,
  every: z.number().min(0.1).max(10).optional(),
  speed: speed().optional(),
  aim: z.enum(['up', 'down', 'left', 'right', 'nearest']).optional(),
  sfx: IdSchema.optional(),
});

export const BehaviorSchema = z.discriminatedUnion('type', [
  FlyingSchema,
  PlatformerSchema,
  TopDownSchema,
  AutoRunnerSchema,
  TapToMoveSchema,
  CollectibleSchema,
  HazardSchema,
  SolidSchema,
  PatrolSchema,
  ChaseSchema,
  FollowSchema,
  ShootSchema,
  SpawnerSchema,
  WavesSchema,
  PowerUpSchema,
  DefeatableSchema,
  BlasterSchema,
]);
export type Behavior = z.infer<typeof BehaviorSchema>;
export type BehaviorType = Behavior['type'];

// ---------- Entities ----------

/** A template the scenes spawn copies of. */
export const EntitySchema = z.strictObject({
  /** Image slot to draw. Omit for an invisible entity, e.g. a spawner. */
  asset: IdSchema.optional(),
  /** Drawn and collision size in pixels. The SDK picks a default if omitted. */
  size: SizeSchema.optional(),
  /** Collision shape (default `rect`). `none` never collides. */
  body: z.enum(['rect', 'circle', 'none']).optional(),
  behaviors: z.array(BehaviorSchema).max(10),
});
export type Entity = z.infer<typeof EntitySchema>;

// ---------- Rules ----------

export const WinRuleSchema = z.discriminatedUnion('type', [
  /** Collect `count` copies of a collectible entity. */
  z.strictObject({ type: z.literal('collect'), entity: IdSchema, count: z.int().min(1).max(999) }),
  /** Touch the goal entity. */
  z.strictObject({ type: z.literal('reach-goal'), entity: IdSchema }),
  /** Stay alive for this long. */
  z.strictObject({ type: z.literal('survive'), seconds: z.int().min(5).max(600) }),
  /** Defeat `count` copies of an entity. */
  z.strictObject({ type: z.literal('defeat'), entity: IdSchema, count: z.int().min(1).max(999) }),
  /** Reach this score. */
  z.strictObject({ type: z.literal('score'), points: z.int().min(1).max(100_000) }),
  /**
   * "Just play": no winning. The scene goes on until the player stops (or loses, with lives).
   * Only a script's `win()` ends it with a win. Can't be combined with `rules.timeLimit`.
   */
  z.strictObject({ type: z.literal('just-play') }),
]);
export type WinRule = z.infer<typeof WinRuleSchema>;

export const RulesSchema = z.strictObject({
  /** Starting lives. Losing them all loses the game. Omit for no lives. */
  lives: z.int().min(1).max(10).optional(),
  /** Seconds per scene. Running out loses the game. Omit for no time limit. */
  timeLimit: z.int().min(5).max(600).optional(),
  /** How to win each scene. A scene can override it. Winning the last scene wins the game. */
  win: WinRuleSchema,
});
export type Rules = z.infer<typeof RulesSchema>;

// ---------- Scenes ----------

export const SpawnSchema = z.discriminatedUnion('place', [
  /** One copy at a point (the entity's center). */
  z.strictObject({ place: z.literal('at'), entity: IdSchema, x: coord(), y: coord() }),
  /** `count` copies at random (seeded) points inside `area` (default: the whole scene). */
  z.strictObject({
    place: z.literal('scatter'),
    entity: IdSchema,
    count: z.int().min(1).max(200),
    area: AreaSchema.optional(),
  }),
]);
export type Spawn = z.infer<typeof SpawnSchema>;

/** Most tiles one scene's tile map may place. */
export const MAX_TILES = 2000;

/**
 * A tile map: a grid of characters. Each character in `legend` places one copy of its entity
 * centered in that cell; `.` and spaces are empty. Row 0 is the top.
 */
export const TileMapSchema = z.strictObject({
  /** Cell size in pixels (cells are square). */
  size: z.int().min(8).max(512),
  /** Character → entity id, e.g. `{ "#": "ground", "*": "star" }`. */
  legend: z.record(
    z.string().regex(/^[^.\s]$/u, {
      error: (issue) =>
        `Invalid legend key ${JSON.stringify(issue.input)}. Use a single character other than "." and space (those mean empty).`,
    }),
    IdSchema,
  ),
  rows: z.array(z.string().max(400)).min(1).max(400),
  /** Where the grid's top-left corner is in the world. Default (0, 0). */
  origin: z
    .strictObject({ x: z.number().min(0).max(WORLD_MAX), y: z.number().min(0).max(WORLD_MAX) })
    .optional(),
});
export type TileMap = z.infer<typeof TileMapSchema>;

/** One placed tile: which legend character, its entity, and its cell center. */
export interface TileCell {
  char: string;
  entity: string;
  row: number;
  column: number;
  x: number;
  y: number;
}

/** Every tile a map places, row by row (characters not in the legend are skipped). */
export function tileCells(tiles: TileMap): TileCell[] {
  const cells: TileCell[] = [];
  const ox = tiles.origin?.x ?? 0;
  const oy = tiles.origin?.y ?? 0;
  tiles.rows.forEach((line, row) => {
    [...line].forEach((char, column) => {
      const entity = Object.hasOwn(tiles.legend, char) ? tiles.legend[char] : undefined;
      if (entity === undefined) return;
      cells.push({
        char,
        entity,
        row,
        column,
        x: ox + (column + 0.5) * tiles.size,
        y: oy + (row + 0.5) * tiles.size,
      });
    });
  });
  return cells;
}

/**
 * Level generation, run when the scene loads (seeded, so a seed always gives the same level).
 * Gaps are worked out from the player's jump, so generated levels are always reachable.
 */
export const GenerateSchema = z.discriminatedUnion('type', [
  /** A tower of platforms going up from the bottom (platformer). */
  z.strictObject({
    type: z.literal('platforms'),
    /** A `solid` entity (usually `oneWay`). */
    platform: IdSchema,
    count: z.int().min(1).max(50),
    /** Placed just above each platform. */
    collectible: IdSchema.optional(),
    /** Placed on the top platform. */
    goal: IdSchema.optional(),
  }),
  /** Hazards along the ground, spaced to be jumped one at a time (auto-runner, platformer). */
  z.strictObject({
    type: z.literal('obstacles'),
    /** A `hazard` entity. */
    obstacle: IdSchema,
    count: z.int().min(1).max(100),
    /** Floats between obstacles at jump height. */
    collectible: IdSchema.optional(),
    /** Placed at the end of the course. */
    goal: IdSchema.optional(),
  }),
]);
export type Generate = z.infer<typeof GenerateSchema>;

/** Movement behaviors that can jump (needed by both generators). */
export const JUMPING_MOVEMENTS = ['platformer', 'auto-runner'] as const;

/**
 * A shaped ground for a 3D walk-around scene (top-down or tap-to-move hero): hills, slopes and
 * edges the hero walks on, instead of a flat floor with walls. Usually made by the platform from
 * a model of the land (a diorama of the kid's world picture), not written by hand.
 */
/** Scenery scattered over ground around a land: drawn only, the same places every time. */
const ScatterSchema = z
  .array(
    z.strictObject({
      slot: IdSchema,
      spacing: z.number().min(150).max(8000),
      size: z.number().min(10).max(600),
      /**
       * Only in this region of endless ground (regions are big patches the seed picks, each with
       * its own tint and its own things); in every region without it.
       */
      region: z.int().min(0).max(3).optional(),
      /** This many together at each place (a landmark: a little group of houses), default 1. */
      cluster: z.int().min(1).max(8).optional(),
    }),
  )
  .max(24);

export const GroundSchema = z
  .strictObject({
    /**
     * A `terrain` slot drawn as the land. With a model, the model is scaled evenly so its
     * footprint fits the scene, centered, its lowest point at height 0 (the same fit the
     * heights were read with); without one, the heights are drawn as a smooth hillside.
     */
    slot: IdSchema,
    /**
     * Ground height at evenly spaced points covering the scene, in world pixels (up is
     * positive): `columns` across, `rows` from the top (far) edge to the bottom, row by row.
     * A negative value means no land there: the hero can't go (the edge of an island, a pond).
     */
    heights: z.strictObject({
      columns: z.int().min(2).max(128),
      rows: z.int().min(2).max(128),
      data: z.array(z.number().min(-1).max(4000)).max(16384),
    }),
    /** The steepest slope the hero walks up, in degrees (default 40). Steeper ground blocks. */
    maxSlope: z.number().min(5).max(80).optional(),
    /**
     * Where the land sits in a bigger scene (world pixels): its model and `heights` cover this
     * rectangle instead of the whole scene. With `around`, the world goes on past it.
     */
    area: z
      .strictObject({
        x: z.number().min(0),
        y: z.number().min(0),
        width: z.number().positive(),
        height: z.number().positive(),
      })
      .optional(),
    /**
     * Gentle ground all around the land (an expansive world): heights at evenly spaced points
     * covering the whole scene, like `heights`, drawn in the floor's picture. Inside `area` the
     * land wins wherever it has land.
     */
    around: z
      .strictObject({
        columns: z.int().min(2).max(128),
        rows: z.int().min(2).max(128),
        data: z.array(z.number().min(0).max(4000)).max(16384),
        /**
         * Scenery scattered over this ground (pieces at least 64 px tall are solid: the hero
         * bumps into them; smaller ones are walked through): each `terrain`
         * slot's model about every `spacing` world pixels, `size` pixels tall, the same places
         * every time. Never on the land, at the world's edge or at the hero's start.
         */
        scatter: ScatterSchema.optional(),
      })
      .optional(),
    /**
     * Endless ground around the land (a world with no end): gentle hills made from `seed` wherever
     * the hero goes, rising to meet the land's rim, with `scatter`ed scenery; nothing stored, so
     * the scene can be up to ENDLESS_SIZE. Takes the place of `around`.
     */
    endless: z
      .strictObject({
        seed: z.int().min(0).max(2_147_483_647),
        scatter: ScatterSchema.optional(),
      })
      .optional(),
  })
  .refine((g) => g.heights.data.length === g.heights.columns * g.heights.rows, {
    message: 'ground heights need columns x rows values',
    path: ['heights', 'data'],
  })
  .refine((g) => !g.around || g.around.data.length === g.around.columns * g.around.rows, {
    message: 'ground around needs columns x rows values',
    path: ['around', 'data'],
  });
export type Ground = z.infer<typeof GroundSchema>;

export const SceneSchema = z.strictObject({
  id: IdSchema,
  /** World size. Defaults to the display size; make it bigger for a scrolling level. */
  size: WorldSizeSchema.optional(),
  /** Background layers, back to front. */
  background: z
    .array(
      z.strictObject({
        slot: IdSchema,
        /** 0 = fixed to the screen, 1 = moves with the world. */
        parallax: z.number().min(0).max(1).optional(),
      }),
    )
    .max(5)
    .optional(),
  /** `music` slot to loop. */
  music: IdSchema.optional(),
  camera: z.strictObject({ follow: IdSchema }).optional(),
  spawns: z.array(SpawnSchema).min(1).max(200),
  /** A tile map placed after `spawns` (ground, platforms, walls, rows of stars...). */
  tiles: TileMapSchema.optional(),
  /** Level generation, run after `spawns` and `tiles`. */
  generate: z.array(GenerateSchema).max(4).optional(),
  /** Overrides `rules.win` for this scene. */
  win: WinRuleSchema.optional(),
  /** A shaped ground for 3D walk-around games (hills and edges); a flat floor if omitted. */
  ground: GroundSchema.optional(),
  /** Short lines shown one after another when the scene starts (about 2.5 s each). */
  intro: z.array(z.string().trim().min(1).max(80)).max(5).optional(),
});
export type Scene = z.infer<typeof SceneSchema>;

// ---------- Script hooks ----------

/** Limit hooks to one scene. All scenes if omitted. */
const sceneFilter = () => IdSchema.optional();

export const HookSchema = z.discriminatedUnion('on', [
  /** When a scene starts. */
  z.strictObject({ on: z.literal('start'), script: ScriptNameSchema, scene: sceneFilter() }),
  /** Every fixed game step. Keep it cheap. */
  z.strictObject({ on: z.literal('update'), script: ScriptNameSchema, scene: sceneFilter() }),
  /** Every `seconds` of game time. */
  z.strictObject({
    on: z.literal('every'),
    script: ScriptNameSchema,
    seconds: seconds(),
    scene: sceneFilter(),
  }),
  /** When an `a` touches a `b`. */
  z.strictObject({ on: z.literal('collide'), script: ScriptNameSchema, a: IdSchema, b: IdSchema }),
  /** When the player collects this collectible entity. */
  z.strictObject({ on: z.literal('collect'), script: ScriptNameSchema, entity: IdSchema }),
  /** When the player defeats this entity (stomp or blaster shot). */
  z.strictObject({ on: z.literal('defeat'), script: ScriptNameSchema, entity: IdSchema }),
  /** When the player loses a life. */
  z.strictObject({ on: z.literal('life-lost'), script: ScriptNameSchema }),
  z.strictObject({ on: z.literal('win'), script: ScriptNameSchema }),
  z.strictObject({ on: z.literal('lose'), script: ScriptNameSchema }),
]);
export type Hook = z.infer<typeof HookSchema>;

// ---------- Manifest ----------

/** How a game is drawn: flat (`2d`, the default) or as a 3D scene (`3d`). Gameplay is the same. */
export const GAME_VIEWS = GAME_LOOKS;
export type GameView = (typeof GAME_VIEWS)[number];

/**
 * Where a 3D walk-around game (top-down or tap-to-move hero) is seen from: `behind` the hero
 * (the default) or from `above`, like a board. Side-on games ignore it.
 */
export const GAME_CAMERAS_3D = ['behind', 'above'] as const;

/**
 * World themes: hand-made 3D settings the platform builds round a walk-around game (floor
 * tiles, walls, furniture) from a model kit. The platform sets `display.theme` from the kid's
 * setting; the SDK keeps the matching layouts.
 */
export const GAME_THEMES = ['space-station'] as const;
export type GameTheme = (typeof GAME_THEMES)[number];

/**
 * How Pixel names each theme's place to a kid, as a tap choice. Themes dress walk-around games
 * (seen from behind or above), so Pixel offers these first for those games.
 */
export const THEME_PLACES: Record<GameTheme, string> = {
  'space-station': 'A space station',
};

/**
 * Backdrops: hand-made scenery the platform puts behind a 3D side-view game (jumping, running,
 * flying), so the sky above the level isn't empty: rows of trees, castle towers, palms or
 * pines from the model kits, plus clouds or stars. Set by the platform from the kid's place.
 */
export const GAME_BACKDROPS = [
  'forest',
  'jungle',
  'castle',
  'snow',
  'beach',
  'space',
  'meadow',
  'sky',
] as const;
export type GameBackdrop = (typeof GAME_BACKDROPS)[number];

/**
 * A 3D game's mood: one look for everything in it (lighting, sky and fog tint, outlines), so
 * characters and things from different sources look like one game. Set by the platform from the
 * Game Director's design or the kid's place.
 */
export const GAME_MOODS = [
  'bright',
  'cozy',
  'adventure',
  'spooky',
  'calm',
  'silly',
  'space',
] as const;
export type GameMood = (typeof GAME_MOODS)[number];

/** The models each backdrop uses (`pack/model`, from assets/packs); the builder copies them. */
export const BACKDROP_PIECES: Record<GameBackdrop, readonly string[]> = {
  forest: [
    'kenney-nature/tree-default',
    'kenney-nature/tree-pine-default-a',
    'kenney-nature/plant-bush-large',
  ],
  jungle: [
    'kenney-nature/tree-palm',
    'kenney-nature/tree-default',
    'kenney-nature/plant-bush-large',
  ],
  castle: ['kenney-castle/tower-square', 'kenney-castle/wall', 'kenney-castle/tree-large'],
  snow: ['kenney-nature/tree-pine-default-a', 'kenney-nature/rock-large-a'],
  beach: ['kenney-nature/tree-palm', 'kenney-nature/rock-large-a'],
  space: ['kenney-space/meteor', 'kenney-space/rock-crystals'],
  meadow: ['kenney-nature/tree-default', 'kenney-nature/plant-bush-large'],
  sky: [],
};

/**
 * The kinds of light a 3D world can have; each has a recipe in the SDK (`three/look.ts`): the
 * sun or moon, the soft fill in the shade, glow and fog.
 */
export const LOOK_LIGHTS = ['day', 'golden', 'night', 'underwater', 'space', 'indoor'] as const;
export type LookLight = (typeof LOOK_LIGHTS)[number];

/**
 * What the land does past one side of a walk-around game's play area: rolling `hills`, stepped
 * `cliffs`, a `river` with cliffs behind it, open `water` to the horizon, or a `drop` to clouds.
 */
export const LAYOUT_SIDES = ['hills', 'cliffs', 'river', 'water', 'drop'] as const;
export type LayoutSide = (typeof LAYOUT_SIDES)[number];

/**
 * The shape of the world in the picture, drawn around a flat walk-around game in place of plain
 * walls: what is on each side (the near side stays low, so nothing hides the hero), the path, the
 * waterfall, and the picture's key things standing where they are in it. Look only: nothing here
 * touches the rules or the play area.
 */
export const WorldLayoutSchema = z.strictObject({
  far: z.enum(LAYOUT_SIDES),
  left: z.enum(LAYOUT_SIDES),
  right: z.enum(LAYOUT_SIDES),
  /** The land's color when it is grass around a path (without it, the ground's own picture). */
  land: ColorSchema.optional(),
  /** A path winding from the hero's start to the far side: the ground's picture, or a color. */
  path: z.union([z.literal('ground'), ColorSchema]).optional(),
  water: ColorSchema.optional(),
  rock: ColorSchema.optional(),
  /** The side a waterfall comes down (cliffs, or a river's far bank). */
  waterfall: z.enum(['far', 'left', 'right']).optional(),
  /** Key things: the asset slot that draws each, how tall (world pixels), and where. */
  things: z
    .array(
      z.strictObject({
        slot: IdSchema,
        height: z.int().min(10).max(1200),
        at: z
          .array(z.enum(['far', 'left', 'right']))
          .min(1)
          .max(3),
        count: z.int().min(1).max(16),
        /** Drawn all in this color (a kit's brown rock in a world of grey ones). */
        color: ColorSchema.optional(),
      }),
    )
    .max(12),
});
export type WorldLayout = z.infer<typeof WorldLayoutSchema>;

/**
 * A 3D world's look, set by the platform from the kid's picture (never written by the coder):
 * its kind of light, its own colors, and the things that glow. Every field is optional; the
 * kind of light's recipe fills in the rest.
 */
export const LookSchema = z.strictObject({
  light: z.enum(LOOK_LIGHTS).optional(),
  colors: z
    .strictObject({
      /** The sky high up, and where it meets the land. */
      sky: ColorSchema.optional(),
      horizon: ColorSchema.optional(),
      /** The sun's (or moon's) light, the soft fill in the shade, the far haze. */
      sun: ColorSchema.optional(),
      fill: ColorSchema.optional(),
      fog: ColorSchema.optional(),
      /** The ground's grass and paths, for a floor drawn without a picture. */
      grass: ColorSchema.optional(),
      path: ColorSchema.optional(),
    })
    .optional(),
  /** How much bright things bloom (0-1). */
  glow: z.number().min(0).max(1).optional(),
  /** Color richness (1 = as drawn). */
  saturation: z.number().min(0.5).max(1.5).optional(),
  /** Asset slots that glow (lamps, windows, crystals), so they shine at night. */
  glowing: z.array(IdSchema).max(20).optional(),
  /** Walk-around games on a flat floor: the picture's land and things around the play area. */
  layout: WorldLayoutSchema.optional(),
});
export type Look = z.infer<typeof LookSchema>;

export const DisplaySchema = z.strictObject({
  width: z.int().min(1).max(DISPLAY_MAX).optional(),
  height: z.int().min(1).max(DISPLAY_MAX).optional(),
  backgroundColor: ColorSchema.optional(),
  /** `2d` (default): drawn flat. `3d`: drawn as a 3D scene with the same rules and physics. */
  view: z.enum(GAME_VIEWS).optional(),
  /** 3D walk-around games: `behind` the hero (default) or from `above`. */
  camera: z.enum(GAME_CAMERAS_3D).optional(),
  /** 3D walk-around games: a world theme the platform builds round the play area. */
  theme: z.enum(GAME_THEMES).optional(),
  /** 3D side-view games: scenery behind the level (trees, towers, clouds). */
  backdrop: z.enum(GAME_BACKDROPS).optional(),
  /** 3D games: the look that ties everything together (see GAME_MOODS). */
  mood: z.enum(GAME_MOODS).optional(),
  /** 3D games: drawn as chunky pixel art (low resolution, sharp pixels). */
  pixel: z.boolean().optional(),
  /** 3D games: the world's light and colors, set by the platform (see LookSchema). */
  look: LookSchema.optional(),
});

/** Default display size; matches the SDK's `createGame` defaults (9:16 portrait). */
export const DEFAULT_DISPLAY = { width: 720, height: 1280 } as const;

/** The manifest's shape without cross-reference checks (see GameManifestSchema). */
export const ManifestShapeSchema = z.strictObject({
  manifestVersion: z.literal(MANIFEST_VERSION),
  title: z.string().trim().min(1).max(40),
  display: DisplaySchema.optional(),
  /**
   * The main touch control, as in the Game Spec. Keyboard and gamepad always work. Tilt is
   * only switched on (and motion permission only asked for) when this is `tilt`.
   */
  controls: ControlSchemeSchema.optional(),
  /** Where the HUD sits (default `top`). Use `bottom` when the top of the screen matters. */
  hud: z.strictObject({ at: z.enum(['top', 'bottom']).optional() }).optional(),
  assets: z.record(IdSchema, AssetSlotSchema),
  entities: z.record(IdSchema, EntitySchema),
  /** The entity the kid controls. */
  player: IdSchema,
  rules: RulesSchema,
  /** Levels, played in order. */
  scenes: z.array(SceneSchema).min(1).max(20),
  hooks: z.array(HookSchema).max(50),
});

export type GameManifest = z.infer<typeof ManifestShapeSchema>;

/** One problem found by {@link checkManifestReferences}. */
export interface ManifestIssue {
  path: (string | number)[];
  message: string;
}

/**
 * Checks what the shape alone can't: every referenced id exists and has the right kind, the
 * player is set up correctly, and the rules fit together. Returns an empty list if all is well.
 */
export function checkManifestReferences(manifest: GameManifest): ManifestIssue[] {
  const issues: ManifestIssue[] = [];
  const add = (path: (string | number)[], message: string) => issues.push({ path, message });

  const slotIds = Object.keys(manifest.assets);
  const entityIds = Object.keys(manifest.entities);
  const sceneIds = manifest.scenes.map((s) => s.id);
  const hasLives = manifest.rules.lives !== undefined;

  /** Checks that `id` names a slot of one of `kinds`. */
  const checkSlot = (path: (string | number)[], id: string, kinds: readonly AssetSlotKind[]) => {
    const slot = manifest.assets[id];
    const wanted = kinds.length === 1 ? `a ${kinds[0]} slot` : `an image slot`;
    if (!slot) {
      const matching = slotIds.filter((s) => kinds.includes(manifest.assets[s]!.kind));
      add(
        path,
        `Unknown asset slot ${JSON.stringify(id)}. ${suggestion(id, slotIds)}Add it to "assets" or use ${wanted}: ${quoteList(matching)}.`,
      );
    } else if (!kinds.includes(slot.kind)) {
      add(
        path,
        `Asset slot ${JSON.stringify(id)} is a ${slot.kind} slot, but this needs ${wanted} (${kinds.join(', ')}).`,
      );
    }
  };

  /** Checks that `id` names an entity. Returns the entity if it exists. */
  const checkEntity = (path: (string | number)[], id: string): Entity | undefined => {
    const entity = manifest.entities[id];
    if (!entity) {
      add(
        path,
        `Unknown entity ${JSON.stringify(id)}. ${suggestion(id, entityIds)}Known entities: ${quoteList(entityIds)}.`,
      );
    }
    return entity;
  };

  const hasBehavior = (entity: Entity, type: BehaviorType) =>
    entity.behaviors.some((b) => b.type === type);

  // --- Player ---
  const player = checkEntity(['player'], manifest.player);
  if (player) {
    const moves = player.behaviors.filter((b) => isMovement(b.type));
    if (moves.length === 0) {
      add(
        ['entities', manifest.player, 'behaviors'],
        `The player needs exactly one movement behavior. Add one of: ${quoteList(MOVEMENT_BEHAVIORS)}.`,
      );
    }
  }

  // --- Entities and behaviors ---
  for (const [id, entity] of Object.entries(manifest.entities)) {
    const base = ['entities', id];
    if (entity.asset !== undefined) checkSlot([...base, 'asset'], entity.asset, IMAGE_SLOT_KINDS);

    const seen = new Set<BehaviorType>();
    const moves = entity.behaviors.filter((b) => isMovement(b.type)).map((b) => b.type);
    entity.behaviors.forEach((behavior, i) => {
      const path = [...base, 'behaviors', i];
      if (seen.has(behavior.type)) {
        add(
          path,
          `Duplicate behavior ${JSON.stringify(behavior.type)}. Each entity can have each behavior once.`,
        );
      }
      seen.add(behavior.type);

      if (isMovement(behavior.type)) {
        if (id !== manifest.player) {
          add(
            path,
            `Only the player (${JSON.stringify(manifest.player)}) can have a movement behavior like ${JSON.stringify(behavior.type)}. To move other entities use "patrol", "chase", "follow" (a pet), or a spawner's "velocity".`,
          );
        } else if (moves.length > 1 && moves.indexOf(behavior.type) > 0) {
          add(
            path,
            `The player has more than one movement behavior (${moves.join(', ')}). Keep exactly one.`,
          );
        }
      }

      switch (behavior.type) {
        case 'collectible':
        case 'power-up':
          if (id === manifest.player)
            add(
              path,
              `The player can't be ${behavior.type === 'collectible' ? 'a collectible' : 'a power-up'}.`,
            );
          if (behavior.sfx !== undefined) checkSlot([...path, 'sfx'], behavior.sfx, ['sfx']);
          if (behavior.type === 'power-up' && behavior.effect === 'extra-life') {
            if (!hasLives)
              add(
                [...path, 'effect'],
                `"extra-life" needs lives. Set "rules.lives" or pick another effect.`,
              );
            if (behavior.seconds !== undefined)
              add([...path, 'seconds'], `"extra-life" is instant; remove "seconds".`);
          }
          break;
        case 'hazard':
          if (id === manifest.player) add(path, `The player can't be a hazard.`);
          if (behavior.sfx !== undefined) checkSlot([...path, 'sfx'], behavior.sfx, ['sfx']);
          if ((behavior.effect ?? 'lose-life') === 'lose-life' && !hasLives) {
            add(
              [...path, 'effect'],
              `This hazard costs a life (the default "effect"), but the game has no lives. Set "rules.lives" or use "effect": "lose-game".`,
            );
          }
          break;
        case 'shoot':
          checkSpawned([...path, 'projectile'], behavior.projectile);
          break;
        case 'follow':
          if (id === manifest.player) add(path, `The player can't follow itself.`);
          for (const other of ['patrol', 'chase'] as const)
            if (hasBehavior(entity, other))
              add(
                path,
                `"follow" and "${other}" both move it. Keep one: "follow" for a pet or friend, "${other}" for an enemy.`,
              );
          break;
        case 'blaster':
          if (id !== manifest.player) {
            add(path, `Only the player (${JSON.stringify(manifest.player)}) can have a "blaster".`);
          }
          checkSpawned([...path, 'projectile'], behavior.projectile);
          if (behavior.sfx !== undefined) checkSlot([...path, 'sfx'], behavior.sfx, ['sfx']);
          break;
        case 'defeatable':
          if (id === manifest.player) add(path, `The player can't be "defeatable".`);
          if (behavior.sfx !== undefined) checkSlot([...path, 'sfx'], behavior.sfx, ['sfx']);
          break;
        case 'spawner':
        case 'waves':
          checkSpawned([...path, 'entity'], behavior.entity);
          break;
      }
    });
  }

  /** Entities created by behaviors must exist and must not be the player. */
  function checkSpawned(path: (string | number)[], target: string) {
    if (target === manifest.player) {
      add(path, `The player can't be spawned by a behavior; spawn it once per scene in "spawns".`);
    } else {
      checkEntity(path, target);
    }
  }

  // --- Rules ---
  const { rules } = manifest;
  if (rules.timeLimit !== undefined && rules.win.type === 'survive') {
    add(
      ['rules', 'timeLimit'],
      `"timeLimit" loses the game when time runs out, but the win rule is "survive". Remove one of them.`,
    );
  }
  if (rules.timeLimit !== undefined && rules.win.type === 'just-play') {
    add(
      ['rules', 'timeLimit'],
      `"timeLimit" loses the game when time runs out, but the win rule is "just-play" (no winning), so the game could only be lost. Remove "timeLimit".`,
    );
  }

  /** Checks a win rule against the entities a scene can produce. */
  const checkWin = (path: (string | number)[], win: WinRule, scene: Scene) => {
    if (win.type === 'survive' && rules.timeLimit !== undefined && path[0] === 'scenes') {
      add(path, `"survive" can't be combined with "rules.timeLimit". Remove one of them.`);
    }
    if (win.type === 'just-play' && rules.timeLimit !== undefined && path[0] === 'scenes') {
      add(path, `"just-play" can't be combined with "rules.timeLimit". Remove "timeLimit".`);
    }
    if (win.type !== 'collect' && win.type !== 'reach-goal' && win.type !== 'defeat') return;
    const entity = checkEntity([...path, 'entity'], win.entity);
    if (!entity) return;
    if (win.entity === manifest.player) {
      add([...path, 'entity'], `The win target can't be the player.`);
      return;
    }
    if (win.type === 'defeat' && !hasBehavior(entity, 'defeatable')) {
      add(
        [...path, 'entity'],
        `To win by defeating ${JSON.stringify(win.entity)}, that entity needs a "defeatable" behavior (stomp or blaster shots).`,
      );
    }
    if (win.type === 'collect' && !hasBehavior(entity, 'collectible')) {
      add(
        [...path, 'entity'],
        `To win by collecting ${JSON.stringify(win.entity)}, that entity needs a "collectible" behavior.`,
      );
    }
    if (!producedEntities(manifest, scene).has(win.entity)) {
      add(
        [...path, 'entity'],
        `Scene ${JSON.stringify(scene.id)} can never be won: it has no ${JSON.stringify(win.entity)}. Spawn it in the scene or add a spawner for it.`,
      );
    }
  };

  // --- Scenes ---
  const seenScenes = new Set<string>();
  const display = {
    width: manifest.display?.width ?? DEFAULT_DISPLAY.width,
    height: manifest.display?.height ?? DEFAULT_DISPLAY.height,
  };
  manifest.scenes.forEach((scene, si) => {
    const base = ['scenes', si];
    if (seenScenes.has(scene.id))
      add(
        [...base, 'id'],
        `Duplicate scene id ${JSON.stringify(scene.id)}. Scene ids must be unique.`,
      );
    seenScenes.add(scene.id);

    const world = scene.size ?? display;
    scene.background?.forEach((layer, li) =>
      checkSlot([...base, 'background', li, 'slot'], layer.slot, ['background']),
    );
    if (scene.music !== undefined) checkSlot([...base, 'music'], scene.music, ['music']);

    if (scene.tiles) {
      const tiles = scene.tiles;
      const tbase = [...base, 'tiles'];
      for (const [char, entity] of Object.entries(tiles.legend)) {
        const path = [...tbase, 'legend', char];
        if (entity === manifest.player) {
          add(
            path,
            `The player can't be placed by tiles; spawn it once in "spawns" with "place": "at".`,
          );
        } else {
          checkEntity(path, entity);
        }
      }
      const cells = tileCells(tiles);
      if (cells.length > MAX_TILES) {
        add(
          [...tbase, 'rows'],
          `The tile map places ${cells.length} tiles; the most is ${MAX_TILES}. Use bigger tiles or fewer of them.`,
        );
      }
      const ox = tiles.origin?.x ?? 0;
      const oy = tiles.origin?.y ?? 0;
      const columns = Math.max(...tiles.rows.map((r) => [...r].length));
      const gridW = ox + columns * tiles.size;
      const gridH = oy + tiles.rows.length * tiles.size;
      if (cells.length > 0 && (gridW > world.width || gridH > world.height)) {
        add(
          [...tbase, 'rows'],
          `The tile map is ${gridW} x ${gridH} pixels (with its origin) but the scene is ${world.width} x ${world.height}. Make the scene bigger ("size") or the map smaller.`,
        );
      }
      const used = new Set(cells.map((c) => c.char));
      const unknown = [...new Set(tiles.rows.join('').replace(/[.\s]/gu, ''))].filter(
        (c) => !used.has(c),
      );
      if (unknown.length > 0) {
        add(
          [...tbase, 'legend'],
          `Characters ${quoteList(unknown)} appear in "rows" but not in "legend". Add them to the legend or use "." for empty.`,
        );
      }
    }

    scene.generate?.forEach((gen, gi) => {
      const gpath = [...base, 'generate', gi];
      const playerMove = manifest.entities[manifest.player]?.behaviors.find((b) =>
        (JUMPING_MOVEMENTS as readonly string[]).includes(b.type),
      );
      if (!playerMove) {
        add(
          gpath,
          `"${gen.type}" generation needs a player that can jump: use ${quoteList(JUMPING_MOVEMENTS)} movement.`,
        );
      }
      const main = gen.type === 'platforms' ? gen.platform : gen.obstacle;
      const mainKey = gen.type === 'platforms' ? 'platform' : 'obstacle';
      const needs = gen.type === 'platforms' ? 'solid' : 'hazard';
      const mainEntity = checkEntity([...gpath, mainKey], main);
      if (mainEntity && !hasBehavior(mainEntity, needs)) {
        add(
          [...gpath, mainKey],
          `${JSON.stringify(main)} needs a "${needs}" behavior to be used as a generated ${mainKey}.`,
        );
      }
      if (main === manifest.player) add([...gpath, mainKey], `The player can't be generated.`);
      for (const key of ['collectible', 'goal'] as const) {
        const id = gen[key];
        if (id === undefined) continue;
        if (id === manifest.player) add([...gpath, key], `The player can't be generated.`);
        else checkEntity([...gpath, key], id);
      }
    });

    let playerSpawns = 0;
    scene.spawns.forEach((spawn, pi) => {
      const path = [...base, 'spawns', pi];
      checkEntity([...path, 'entity'], spawn.entity);
      if (spawn.place === 'at') {
        if (spawn.entity === manifest.player) playerSpawns++;
        if (spawn.x > world.width || spawn.y > world.height) {
          add(
            path,
            `Spawn point (${spawn.x}, ${spawn.y}) is outside the scene (${world.width} x ${world.height}).`,
          );
        }
      } else {
        if (spawn.entity === manifest.player) {
          add([...path, 'place'], `Spawn the player with "place": "at", not "scatter".`);
        }
        if (spawn.area && !areaInside(spawn.area, world)) {
          add([...path, 'area'], `Area goes outside the scene (${world.width} x ${world.height}).`);
        }
      }
    });
    if (playerSpawns !== 1) {
      add(
        [...base, 'spawns'],
        `Each scene must spawn the player (${JSON.stringify(manifest.player)}) exactly once with "place": "at"; this scene spawns it ${playerSpawns} times.`,
      );
    }

    if ((world.width > WORLD_MAX || world.height > WORLD_MAX) && !scene.ground?.endless) {
      add(
        [...base, 'size'],
        `Scene ${JSON.stringify(scene.id)} (${world.width} x ${world.height}) is bigger than ${WORLD_MAX} x ${WORLD_MAX}; only a scene with endless ground ("ground": { "endless": ... }) can be.`,
      );
    }
    if (!scene.camera && (world.width > display.width || world.height > display.height)) {
      add(
        [...base, 'size'],
        `Scene ${JSON.stringify(scene.id)} (${world.width} x ${world.height}) is bigger than the screen (${display.width} x ${display.height}) but has no camera, so part of it can never be seen. Add "camera": { "follow": ${JSON.stringify(manifest.player)} }.`,
      );
    }
    if (scene.camera) {
      const follow = scene.camera.follow;
      if (
        checkEntity([...base, 'camera', 'follow'], follow) &&
        !scene.spawns.some((s) => s.entity === follow)
      ) {
        add(
          [...base, 'camera', 'follow'],
          `The camera follows ${JSON.stringify(follow)}, but this scene doesn't spawn it.`,
        );
      }
    }

    if (scene.win) checkWin([...base, 'win'], scene.win, scene);
    else checkWin(['rules', 'win'], rules.win, scene);
  });

  // --- Hooks ---
  manifest.hooks.forEach((hook, hi) => {
    const path = ['hooks', hi];
    switch (hook.on) {
      case 'start':
      case 'update':
      case 'every':
        if (hook.scene !== undefined && !sceneIds.includes(hook.scene)) {
          add(
            [...path, 'scene'],
            `Unknown scene ${JSON.stringify(hook.scene)}. ${suggestion(hook.scene, sceneIds)}Known scenes: ${quoteList(sceneIds)}.`,
          );
        }
        break;
      case 'collide':
        checkEntity([...path, 'a'], hook.a);
        checkEntity([...path, 'b'], hook.b);
        break;
      case 'collect': {
        const entity = checkEntity([...path, 'entity'], hook.entity);
        if (entity && !hasBehavior(entity, 'collectible') && !hasBehavior(entity, 'power-up')) {
          add(
            [...path, 'entity'],
            `${JSON.stringify(hook.entity)} can't be collected: it needs a "collectible" or "power-up" behavior.`,
          );
        }
        break;
      }
      case 'defeat': {
        const entity = checkEntity([...path, 'entity'], hook.entity);
        if (entity && !hasBehavior(entity, 'defeatable')) {
          add(
            [...path, 'entity'],
            `${JSON.stringify(hook.entity)} can't be defeated: it needs a "defeatable" behavior.`,
          );
        }
        break;
      }
      case 'life-lost':
        if (!hasLives)
          add(
            path,
            `"life-lost" never fires because the game has no lives. Set "rules.lives" or remove this hook.`,
          );
        break;
    }
  });

  return issues;
}

function isMovement(type: BehaviorType): boolean {
  return (MOVEMENT_BEHAVIORS as readonly string[]).includes(type);
}

function areaInside(area: Area, world: { width: number; height: number }): boolean {
  return area.x + area.width <= world.width && area.y + area.height <= world.height;
}

/** Entities a scene can contain: its spawns, plus anything their behaviors create. */
function producedEntities(manifest: GameManifest, scene: Scene): Set<string> {
  const found = new Set<string>();
  const queue = [
    ...scene.spawns.map((s) => s.entity),
    ...(scene.tiles ? Object.values(scene.tiles.legend) : []),
    ...(scene.generate ?? []).flatMap((g) => [
      g.type === 'platforms' ? g.platform : g.obstacle,
      ...(g.collectible ? [g.collectible] : []),
      ...(g.goal ? [g.goal] : []),
    ]),
  ];
  while (queue.length > 0) {
    const id = queue.pop()!;
    if (found.has(id)) continue;
    found.add(id);
    for (const b of manifest.entities[id]?.behaviors ?? []) {
      if (b.type === 'shoot' || b.type === 'blaster') queue.push(b.projectile);
      if (b.type === 'spawner' || b.type === 'waves') queue.push(b.entity);
    }
  }
  return found;
}

/** A complete Game Manifest: valid shape and valid cross-references. */
export const GameManifestSchema = ManifestShapeSchema.superRefine((manifest, ctx) => {
  // Reference checks assume a well-formed manifest, and fixing the shape first gives
  // the agent a shorter, clearer error list.
  if (ctx.issues.length > 0) return;
  for (const issue of checkManifestReferences(manifest)) {
    ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message });
  }
});

/** Validates a Game Manifest. Each error is one line: `<path>: <problem>. <how to fix>`. */
export function validateGameManifest(input: unknown): ValidationResult<GameManifest> {
  return validateWith(GameManifestSchema, input);
}

/** Formats a {@link ManifestIssue} as one line, like {@link validateGameManifest} errors. */
export function formatManifestIssue(issue: ManifestIssue): string {
  return `${formatPath(issue.path)}: ${issue.message}`;
}

/**
 * Sparkplay's house style: every picture and model made for any world asks for it, so a kid's
 * candy world and another kid's dragon world look like one game (as everything in Tyler's
 * Hometown Pals comes from one art family). The kid's hero and world pictures set it; what is
 * drawn or made from them keeps their style.
 */
export const HOUSE_STYLE =
  'Art style: a cozy 3D game for kids, like a polished animated film: smooth rounded shapes with soft bevels, slightly chunky toy-like proportions, clean soft materials, warm bright saturated colors, gentle soft light.';

/**
 * The looks a kid can pick for their game ("What should it look like?", Matt, 2026-11-25): each is
 * the sentence every picture and model for that game asks for, so one game's art stays one family.
 * The same at every age. Cartoon is the bright classic platform-game look (Matt: the soft
 * animated-film look didn't read as cartoon); that softer look stays the house style for what no
 * kid picked (the shared library). All stay friendly for young children. Each says how the game
 * is drawn (`view`): Flat, like a drawing, is the one flat (2D) game; the others are 3D. `piece`
 * is the same look for one thing drawn alone (a hero, a danger, a pet, the land) before the 3D
 * maker turns the picture into a model: only its shapes, materials and colors, never a sky or a
 * place, which would end up in the model (`pieceStyle`).
 */
export const ART_STYLES = [
  {
    id: 'cartoon',
    label: 'Cartoon',
    view: '3d',
    prompt:
      'Art style: a bright classic cartoon platform game for kids: bold flat saturated colors, simple chunky rounded shapes, thick dark outlines, a clear blue sky with puffy white clouds and round green hills, cheerful and bouncy; an original look, no famous game or character.',
    piece:
      'Art style: a bright classic cartoon game for kids: bold flat saturated colors, simple chunky rounded shapes, thick dark outlines, no realistic texture or detail, cheerful and bouncy; an original look, no famous game or character.',
  },
  {
    id: 'toy',
    label: 'Toys and clay',
    view: '3d',
    prompt:
      'Art style: a 3D game for kids made of toys: everything looks like soft modeling clay and painted plastic toys, rounded handmade shapes, visible clay texture, bright cheerful colors, soft studio light.',
    piece:
      'Art style: a handmade toy: sculpted from soft modeling clay and painted plastic, thick rounded handmade shapes, visible clay texture with soft fingerprints, bright cheerful colors, no outlines, soft studio light.',
  },
  {
    id: 'blocky',
    label: 'Blocks',
    view: '3d',
    prompt:
      'Art style: a 3D game for kids built from blocks: everything made of chunky cubes and simple boxy shapes, flat bright colors, crisp edges, a few simple patterns, bright even light; an original look, no famous game.',
    piece:
      'Art style: built from blocks: the whole thing made only of chunky cubes and simple boxes with square corners, no round or smooth parts, flat bright colors, crisp edges, a few simple patterns, bright even light; an original look, no famous game or toy brand.',
  },
  {
    id: 'flat',
    label: 'Flat, like a drawing',
    view: '2d',
    prompt:
      'Art style: a flat 2D game for kids, like a bright picture-book drawing: flat shapes with clean dark outlines, bold cheerful colors, simple painted backgrounds, no 3D shading; an original look, no famous game or character.',
    piece:
      'Art style: a flat 2D picture-book drawing: flat shapes with clean dark outlines, bold cheerful colors, no 3D shading; an original look, no famous game or character.',
  },
] as const;
export type ArtStyleId = (typeof ART_STYLES)[number]['id'];

/** The look a kid picked, by its id or label; undefined for their own words or none. */
function pickedStyle(artStyle: string | undefined) {
  const words = (artStyle ?? '').trim().toLowerCase();
  return ART_STYLES.find((s) => s.id === words || s.label.toLowerCase() === words);
}

/**
 * How a game with this art style is drawn, when it's one of the picked styles (its id or label):
 * flat (2D) for "Flat, like a drawing", else 3D. Undefined for the kid's own words or no style
 * (the plan's own view decides).
 */
export function styleView(artStyle: string | undefined): '2d' | '3d' | undefined {
  return pickedStyle(artStyle)?.view;
}

/**
 * The style sentence for a game's art style: a picked style's own sentence, the kid's own words
 * for one (kept short, and kept friendly), or the house style.
 */
export function styleText(artStyle: string | undefined): string {
  const words = (artStyle ?? '').trim();
  if (!words) return HOUSE_STYLE;
  const picked = pickedStyle(words);
  if (picked) return picked.prompt;
  const own = words
    .replace(/[^\w ,.'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, 80);
  return `Art style: ${own}, as a 3D game for kids: clean shapes, clear colors, friendly and never scary.`;
}

/**
 * The style sentence for one thing drawn alone to become a model (a hero, a danger, a thing to
 * collect, a pet, the land): the picked look's `piece` sentence, else the same as `styleText`.
 */
export function pieceStyle(artStyle: string | undefined): string {
  return pickedStyle(artStyle)?.piece ?? styleText(artStyle);
}

/** The look id of what was made in the house style, for a game whose kid picked no look. */
export const HOUSE_LOOK = 'house';

/**
 * A short id for a game's look, kept with every piece made for it so a piece is only used again
 * in a game with the same look: the picked style's id, the kid's own words, or `HOUSE_LOOK`.
 */
export function lookId(artStyle: string | undefined): string {
  const own = (artStyle ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-|-$/g, '');
  return pickedStyle(artStyle)?.id ?? (own || HOUSE_LOOK);
}
