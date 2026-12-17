/**
 * The Game Spec: the contract between Pixel (the designer agent) and the build agents.
 *
 * Every field is wrapped in a {@link Field}, which records where the value came from
 * (`kid` said it, or Pixel `assumed` it) and whether it is `locked` after launch.
 *
 * - Core fields are required to build (see {@link GameSpecSchema}).
 * - Flavor fields are optional.
 * - Freeform notes keep unexpected ideas ("the dragon sneezes rainbows").
 *
 * During the conversation the spec may be incomplete: use {@link GameSpecDraftSchema}
 * and {@link missingCoreFields}.
 */
import { z } from 'zod';
import { validateWith, type ValidationResult } from './errors.js';

/** Current Game Spec schema version. Bump on breaking changes and add a migration. */
export const GAME_SPEC_VERSION = 1;

// Length limits keep specs small and leave no room for long free-text payloads.
const NAME_MAX = 40;
const TEXT_MAX = 200;
const NOTE_MAX = 300;
const LIST_MAX = 10;

const name = () => z.string().trim().min(1).max(NAME_MAX);
const text = () => z.string().trim().min(1).max(TEXT_MAX);

export const FieldSourceSchema = z.enum(['kid', 'assumed']);
export type FieldSource = z.infer<typeof FieldSourceSchema>;

/** Wraps a value with its source and lock state. */
export function field<T extends z.ZodType>(value: T) {
  return z.strictObject({
    value,
    /** `kid` if the kid said it, `assumed` if Pixel filled it in. */
    source: FieldSourceSchema,
    /** True once the game is launched and this field may no longer change. */
    locked: z.boolean(),
  });
}

export interface Field<T> {
  value: T;
  source: FieldSource;
  locked: boolean;
}

// ---------- Core building blocks ----------

/** How the hero moves. One per SDK movement block. */
export const MovementStyleSchema = z.enum([
  'flying',
  'platformer',
  'top-down',
  'auto-runner',
  'tap-to-move',
]);
export type MovementStyle = z.infer<typeof MovementStyleSchema>;

/** The main touch control. Keyboard and gamepad are mapped automatically by the SDK. */
export const ControlSchemeSchema = z.enum(['tap', 'swipe', 'tilt', 'drag', 'buttons']);
export type ControlScheme = z.infer<typeof ControlSchemeSchema>;

export const WinConditionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('collect'), target: name(), count: z.int().min(1).max(999) }),
  z.strictObject({ type: z.literal('reach-goal'), target: name() }),
  z.strictObject({ type: z.literal('survive'), seconds: z.int().min(5).max(600) }),
  z.strictObject({ type: z.literal('defeat'), target: name(), count: z.int().min(1).max(999) }),
  z.strictObject({ type: z.literal('score'), points: z.int().min(1).max(100_000) }),
  /** "Just play": no winning. The game goes on until the kid stops (or loses, if it can be lost). */
  z.strictObject({ type: z.literal('just-play') }),
]);
export type WinCondition = z.infer<typeof WinConditionSchema>;

export const LoseConditionSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('lives'),
    lives: z.int().min(1).max(10),
    /** Names of hazards or enemies that cost a life. */
    loseLifeOn: z.array(name()).min(1).max(LIST_MAX),
  }),
  z.strictObject({ type: z.literal('timer'), seconds: z.int().min(5).max(600) }),
  /** No way to lose (good for the youngest players). */
  z.strictObject({ type: z.literal('none') }),
]);
export type LoseCondition = z.infer<typeof LoseConditionSchema>;

// ---------- Flavor building blocks ----------

export const DifficultySchema = z.enum(['easy', 'medium', 'hard']);

export const CollectibleSchema = z.strictObject({
  name: name(),
  points: z.int().min(0).max(1000).optional(),
});

export const HazardSchema = z.strictObject({ name: name(), description: text().optional() });

export const EnemyBehaviorSchema = z.enum(['patrol', 'chase', 'shoot', 'waves']);

export const EnemySchema = z.strictObject({
  name: name(),
  behavior: EnemyBehaviorSchema,
  description: text().optional(),
});

export const PowerUpEffectSchema = z.enum([
  'speed',
  'shield',
  'magnet',
  'extra-life',
  'double-points',
  'big-jump',
]);

export const PowerUpSchema = z.strictObject({ name: name(), effect: PowerUpEffectSchema });

export const LevelsSchema = z.strictObject({
  count: z.int().min(1).max(20),
  /** How levels change, in plain words, e.g. "more clouds each level". */
  progression: text().optional(),
});

// ---------- Spec sections ----------

const HeroShape = {
  /** What the hero is and does, e.g. "a little dragon who collects stars". Locked at launch. */
  role: field(text()),
  name: field(name()).optional(),
  /** Appearance in plain words. Editable after launch. */
  look: field(text()).optional(),
};

export const CoreSchema = z.strictObject({
  hero: z.strictObject(HeroShape),
  /** The core action and goal in plain words, e.g. "fly around and collect stars". */
  goal: field(text()),
  movement: field(MovementStyleSchema),
  controls: field(ControlSchemeSchema),
  win: field(WinConditionSchema),
  lose: field(LoseConditionSchema),
});

/** How the game looks: `3d` (a 3D scene) or `2d` (flat). Gameplay is the same either way. */
export const GAME_LOOKS = ['2d', '3d'] as const;
export const GameLookSchema = z.enum(GAME_LOOKS);
export type GameLook = z.infer<typeof GameLookSchema>;

/**
 * Where the kid sees the game from: `behind` the hero (a 3D walk-around game), the `side`
 * (jumping, running and flying games) or `above` (looking down at a map). Pixel asks this
 * before a plan is ready; it decides which movements fit.
 */
export const GAME_CAMERAS = ['behind', 'side', 'above'] as const;
export const GameCameraSchema = z.enum(GAME_CAMERAS);
export type GameCamera = z.infer<typeof GameCameraSchema>;

/** Movements that are seen from each camera. */
export const MOVEMENTS_FOR_CAMERA: Record<GameCamera, readonly string[]> = {
  behind: ['top-down', 'tap-to-move'],
  side: ['platformer', 'auto-runner', 'flying'],
  above: ['top-down', 'tap-to-move'],
};

/**
 * The usual camera for a movement: side-on for jumping, running and flying; else behind the hero,
 * or from above like a map in a flat (2D) game (behind the hero needs 3D).
 */
export function cameraFor(movement: string, view?: '2d' | '3d'): GameCamera {
  if (MOVEMENTS_FOR_CAMERA.side.includes(movement)) return 'side';
  return view === '2d' ? 'above' : 'behind';
}

export const FlavorSchema = z.strictObject({
  /** Flat (`2d`) or a 3D scene (`3d`). Without it, games are built flat. */
  view: field(GameLookSchema).optional(),
  /** Where the game is seen from (behind the hero, the side, above). */
  camera: field(GameCameraSchema).optional(),
  title: field(name()).optional(),
  setting: field(text()).optional(),
  artStyle: field(text()).optional(),
  music: field(text()).optional(),
  difficulty: field(DifficultySchema).optional(),
  collectibles: field(z.array(CollectibleSchema).max(LIST_MAX)).optional(),
  hazards: field(z.array(HazardSchema).max(LIST_MAX)).optional(),
  enemies: field(z.array(EnemySchema).max(LIST_MAX)).optional(),
  powerUps: field(z.array(PowerUpSchema).max(LIST_MAX)).optional(),
  levels: field(LevelsSchema).optional(),
});

/** A complete, buildable Game Spec: every core field is present. */
export const GameSpecSchema = z.strictObject({
  specVersion: z.literal(GAME_SPEC_VERSION),
  core: CoreSchema,
  flavor: FlavorSchema,
  notes: z.array(field(z.string().trim().min(1).max(NOTE_MAX))).max(20),
});
export type GameSpec = z.infer<typeof GameSpecSchema>;

/** A spec under construction: same shape, but any core field may still be missing. */
export const GameSpecDraftSchema = GameSpecSchema.extend({
  core: CoreSchema.extend({ hero: z.strictObject(HeroShape).partial() }).partial(),
});
export type GameSpecDraft = z.infer<typeof GameSpecDraftSchema>;

/** How the plan names the kid's pet for the builder: a note starting with this. */
export const PET_NOTE = 'Pet that follows the hero:';

/** The pet the plan's notes name ("a little fox"), if the kid picked one. */
export function petOf(notes: readonly { value: string }[]): string | undefined {
  const note = notes.find((n) => n.value.startsWith(PET_NOTE));
  return note?.value.slice(PET_NOTE.length).trim() || undefined;
}

/** Paths of core fields a draft still needs before it can be built (empty = complete). */
export function missingCoreFields(draft: GameSpecDraft): string[] {
  const { core } = draft;
  const missing: string[] = [];
  if (!core.hero?.role) missing.push('core.hero.role');
  if (!core.goal) missing.push('core.goal');
  if (!core.movement) missing.push('core.movement');
  if (!core.controls) missing.push('core.controls');
  if (!core.win) missing.push('core.win');
  if (!core.lose) missing.push('core.lose');
  return missing;
}

/** Validates a complete Game Spec. */
export function validateGameSpec(input: unknown): ValidationResult<GameSpec> {
  return validateWith(GameSpecSchema, input);
}

/** Validates a draft Game Spec (core fields may be missing). */
export function validateGameSpecDraft(input: unknown): ValidationResult<GameSpecDraft> {
  return validateWith(GameSpecDraftSchema, input);
}
