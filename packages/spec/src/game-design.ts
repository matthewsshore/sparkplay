/**
 * The Game Design: what the Game Director writes from the kid's plan, and what the builder
 * follows. The Game Spec says what the kid wants in their words; the design decides everything
 * the builder used to invent: the characters and things (named so the model library can find
 * them), where they go and how many, the rules with numbers, custom rules stated plainly, the
 * look, and the promises QA will test. No kid-facing text and no personal information.
 *
 * Validated like the spec: small limits, strict shapes, so a model can't sneak in long text.
 */
import { z } from 'zod';
import { validateWith, type ValidationResult } from './errors.js';
import { GAME_BACKDROPS, GAME_MOODS, GAME_THEMES } from './game-manifest.js';
import {
  ControlSchemeSchema,
  DifficultySchema,
  GAME_CAMERAS,
  GAME_LOOKS,
  LoseConditionSchema,
  MovementStyleSchema,
  PowerUpEffectSchema,
  WinConditionSchema,
} from './game-spec.js';

export const GAME_DESIGN_VERSION = 1;

const ID_MAX = 40;
const TEXT_MAX = 300;
/** Level layouts get more room: they are the builder's map. */
const LAYOUT_MAX = 500;
const LIST_MAX = 12;

/** Ids are kebab-case words, used as slot and entity names: "gold-star", "storm-cloud". */
const id = () =>
  z
    .string()
    .trim()
    .max(ID_MAX)
    .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, 'use kebab-case words like "gold-star"');
const text = () => z.string().trim().min(1).max(TEXT_MAX);

/** What a thing is for in the game. */
export const THING_ROLES = [
  'collectible',
  'enemy',
  'hazard',
  'power-up',
  'goal',
  'helper',
  'terrain',
  'scenery',
] as const;

/** How a thing moves or acts (the engine's blocks). */
export const THING_BEHAVIORS = [
  'still',
  'patrol',
  'chase',
  'shoot',
  'waves',
  'float',
  'spawned',
] as const;

/** The moods a design can pick: the game manifest's (`display.mood`). */
export const MOODS = GAME_MOODS;

export const ThingSchema = z.strictObject({
  /** Slot and entity name, named for what it is so the model library can find a model. */
  id: id(),
  role: z.enum(THING_ROLES),
  /** What it looks like and does, in plain words. */
  description: text(),
  behavior: z.enum(THING_BEHAVIORS).default('still'),
  /** For collectibles: points each. */
  points: z.int().min(0).max(1000).optional(),
  /** For power-ups: the effect. */
  effect: PowerUpEffectSchema.optional(),
  /** Relative size: small (an item), medium (a character), large (a big enemy or tree). */
  size: z.enum(['small', 'medium', 'large']).default('medium'),
});
export type Thing = z.infer<typeof ThingSchema>;

export const LevelPlanSchema = z.strictObject({
  name: z.string().trim().min(1).max(ID_MAX),
  /** Where things go, in plain words ("stars in a winding trail up the hill, clouds above"). */
  layout: z.string().trim().min(1).max(LAYOUT_MAX),
  /**
   * This level's own win rule, when it differs from `rules.win` (collected counts start again
   * at 0 each level, so "30 candies over two levels" is 15 in each).
   */
  win: WinConditionSchema.optional(),
  /** How many of each thing (by id) the level starts with; spawned things say so in rules. */
  counts: z.record(id(), z.int().min(0).max(200)),
  difficulty: DifficultySchema,
});
export type LevelPlan = z.infer<typeof LevelPlanSchema>;

/**
 * A promise in the fixed form QA checks in plain code (`packages/qa/src/scenarios/promises.ts`),
 * so a test can't guess wrong about how our games work. Things are named by their ids.
 * - `collect`: touching one collects it (and adds `points` to the score, when given).
 * - `touch`: touching one costs a life, slows the hero, stops the hero, or pushes the hero away.
 * - `stomp`: landing on one from above removes it (side-view games).
 * - `follows`: it moves toward the hero (a pet, a chaser).
 * - `win`: the game is won by its win rule (QA's rule check).
 * - `lose-all-lives`: losing every life ends the game (game over, never a restart by itself).
 * - `levels-harder`: each level is bigger or has more to do or avoid than the one before.
 */
export const PromiseCheckSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('collect'),
    thing: id(),
    points: z.int().min(1).max(1000).optional(),
  }),
  z.strictObject({
    type: z.literal('touch'),
    thing: id(),
    effect: z.enum(['lose-life', 'slowed', 'stopped', 'pushed']),
  }),
  z.strictObject({ type: z.literal('stomp'), thing: id() }),
  z.strictObject({ type: z.literal('follows'), thing: id() }),
  /** The hero is faster than this enemy or danger, so it can get away (QA reads both speeds). */
  z.strictObject({ type: z.literal('outrun'), thing: id() }),
  z.strictObject({ type: z.literal('win') }),
  z.strictObject({ type: z.literal('lose-all-lives') }),
  z.strictObject({ type: z.literal('levels-harder') }),
]);
export type PromiseCheck = z.infer<typeof PromiseCheckSchema>;

/** Something QA checks after the build: the design's promises to the kid. */
export const PromiseSchema = z.strictObject({
  kind: z.enum(['win', 'lose', 'rule', 'layout']),
  /** One checkable sentence: "collecting 20 gold-star wins", "touching storm-cloud costs a life". */
  text: text(),
  /**
   * The same promise in the form QA checks in plain code, when it is one of them. A promise
   * without it is checked by a test QA's writer makes from the sentence.
   */
  check: PromiseCheckSchema.optional(),
});
export type DesignPromise = z.infer<typeof PromiseSchema>;

export const GameDesignSchema = z.strictObject({
  designVersion: z.literal(GAME_DESIGN_VERSION),
  /** The whole game in one or two sentences. */
  concept: text(),
  look: z.strictObject({
    view: z.enum(GAME_LOOKS),
    camera: z.enum(GAME_CAMERAS),
    mood: z.enum(MOODS),
    /** A 3D walk-around world theme, when the place has one. */
    theme: z.enum(GAME_THEMES).optional(),
    /** A 3D side-view backdrop, when the place has one. */
    backdrop: z.enum(GAME_BACKDROPS).optional(),
    /** The floor or background, named for what it is ("meadow-grass", "space-station-floor"). */
    ground: id(),
  }),
  hero: z.strictObject({
    id: id(),
    description: text(),
    movement: MovementStyleSchema,
    controls: ControlSchemeSchema,
    speed: z.enum(['slow', 'normal', 'fast']).default('normal'),
  }),
  things: z.array(ThingSchema).min(1).max(LIST_MAX),
  rules: z.strictObject({
    /** Targets name thing ids. */
    win: WinConditionSchema,
    lose: LoseConditionSchema,
    /** Things that keep appearing: which, how often (seconds) and at most how many at once. */
    spawning: z
      .array(
        z.strictObject({
          thing: id(),
          everySeconds: z.number().min(0.5).max(60),
          max: z.int().min(1).max(50),
        }),
      )
      .max(LIST_MAX)
      .default([]),
  }),
  levels: z.array(LevelPlanSchema).min(1).max(5),
  /** Rules the engine's blocks don't cover, stated plainly so the builder writes exactly them. */
  customRules: z.array(text()).max(3).default([]),
  /** What QA will test. Every design promises at least how you win. */
  promises: z.array(PromiseSchema).min(1).max(6),
  /** Ideas the engine can't do yet, and what the game does instead. */
  notPossible: z
    .array(z.strictObject({ idea: text(), instead: text() }))
    .max(5)
    .default([]),
});
export type GameDesign = z.infer<typeof GameDesignSchema>;

/**
 * Checks a design against itself: every id it uses is defined once, the win and lose rules
 * name real things, and each level's counts name real things.
 */
export function designProblems(design: GameDesign): string[] {
  const problems: string[] = [];
  const ids = design.things.map((t) => t.id);
  const known = new Set(ids);
  for (const dup of ids.filter((x, i) => ids.indexOf(x) !== i))
    problems.push(`things: "${dup}" is defined twice.`);
  if (known.has(design.hero.id)) problems.push(`things: "${design.hero.id}" is the hero's id.`);
  const win = design.rules.win;
  if ('target' in win && !known.has(win.target))
    problems.push(`rules.win: "${win.target}" is not one of the things.`);
  const lose = design.rules.lose;
  if (lose.type === 'lives')
    for (const name of lose.loseLifeOn)
      if (!known.has(name)) problems.push(`rules.lose: "${name}" is not one of the things.`);
  for (const s of design.rules.spawning)
    if (!known.has(s.thing))
      problems.push(`rules.spawning: "${s.thing}" is not one of the things.`);
  design.levels.forEach((level, i) => {
    if (level.win && 'target' in level.win && !known.has(level.win.target))
      problems.push(`levels[${i}].win: "${level.win.target}" is not one of the things.`);
    for (const name of Object.keys(level.counts))
      if (!known.has(name))
        problems.push(`levels[${i}].counts: "${name}" is not one of the things.`);
  });
  design.promises.forEach((promise, i) => {
    const problem = checkProblem(design, promise);
    if (problem) problems.push(`promises[${i}].check: ${problem}`);
  });
  if (!design.promises.some((p) => p.kind === 'win'))
    problems.push('promises: add one that says how you win.');
  return problems;
}

/** Which roles each check can name (a slime puddle that slows may be terrain). */
const CHECK_ROLES: Record<string, readonly string[]> = {
  collect: ['collectible', 'power-up'],
  'touch:lose-life': ['enemy', 'hazard'],
  touch: ['enemy', 'hazard', 'terrain', 'helper'],
  stomp: ['enemy'],
  follows: ['enemy', 'helper'],
  outrun: ['enemy', 'hazard'],
};

/** What's wrong with a promise's check against the design, or undefined. */
function checkProblem(design: GameDesign, promise: DesignPromise): string | undefined {
  const check = promise.check;
  if (!check) return undefined;
  if (check.type === 'win' && promise.kind !== 'win')
    return 'a win check belongs to a win promise.';
  if (check.type === 'lose-all-lives' && design.rules.lose.type !== 'lives')
    return 'the game has no lives to lose.';
  if (check.type === 'levels-harder' && design.levels.length < 2)
    return 'the game has only one level.';
  if (check.type === 'stomp' && design.hero.movement !== 'platformer')
    return 'only side-view jumping games can stomp.';
  if (!('thing' in check)) return undefined;
  const thing = design.things.find((t) => t.id === check.thing);
  if (!thing) return `"${check.thing}" is not one of the things.`;
  const roles =
    CHECK_ROLES[check.type === 'touch' ? `touch:${check.effect}` : check.type] ??
    CHECK_ROLES[check.type]!;
  if (!roles.includes(thing.role))
    return `a ${check.type} check can't name "${check.thing}", a ${thing.role} (use ${roles.join(', ')}).`;
  return undefined;
}

/** Validates a design: its shape, then that it agrees with itself. */
export function validateGameDesign(input: unknown): ValidationResult<GameDesign> {
  const result = validateWith(GameDesignSchema, input);
  if (!result.ok) return result;
  const problems = designProblems(result.value);
  return problems.length ? { ok: false, errors: problems } : result;
}
