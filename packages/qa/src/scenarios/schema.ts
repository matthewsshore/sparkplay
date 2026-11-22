/**
 * Scenario tests: JSON scripts against the test API, e.g. "collecting a star increases the
 * score". JSON (not code) so the QA agent can write them safely from the spec.
 */
import { z } from 'zod';

const value = z.union([z.number(), z.string(), z.boolean(), z.null()]);

/**
 * What a check or `save` reads: `score`, `lives`, `status`, `sceneIndex`, `sceneId`, `time`,
 * `message`, `player.x`, `player.y`, `count.<entity>` (live copies), `collected.<entity>`,
 * `defeated.<entity>`, `powerUps.<effect>` (seconds left, 0 if none).
 */
export const QuantitySchema = z
  .string()
  .regex(
    /^(score|lives|status|sceneIndex|sceneId|time|message|player\.x|player\.y|(count|collected|defeated|powerUps)\.[a-z][a-z0-9-]*)$/,
    {
      error: (i) =>
        `Unknown quantity ${JSON.stringify(i.input)}. Use score, lives, status, sceneIndex, sceneId, time, message, player.x, player.y, count.<entity>, collected.<entity>, defeated.<entity> or powerUps.<effect>.`,
    },
  );

const op = z.enum(['==', '!=', '>', '>=', '<', '<=']);

/** Steps that do something, chosen by their `do`. */
export const DoStepSchema = z.discriminatedUnion('do', [
  z.strictObject({ do: z.literal('cheat'), invincible: z.boolean() }),
  z.strictObject({
    do: z.literal('teleport'),
    /** A point, or the nearest live copy of an entity (optionally offset). */
    to: z.union([
      z.strictObject({ x: z.number(), y: z.number() }),
      z.strictObject({ entity: z.string(), dx: z.number().optional(), dy: z.number().optional() }),
    ]),
  }),
  z.strictObject({
    do: z.literal('input'),
    actions: z.array(z.enum(['left', 'right', 'up', 'down', 'primary'])),
    pointer: z.strictObject({ x: z.number(), y: z.number() }).nullable().optional(),
  }),
  z.strictObject({ do: z.literal('tap'), x: z.number(), y: z.number() }),
  z.strictObject({ do: z.literal('wait'), seconds: z.number().positive().max(600) }),
  /**
   * Plays the current level by its win rule in plain code (like QA's rule check) until the next
   * level starts or the game is won; fails if it can't. For promises about later levels.
   */
  z.strictObject({ do: z.literal('finishLevel') }),
  /** Waits until a check passes (up to `seconds`); fails if it never does. */
  z.strictObject({
    do: z.literal('waitUntil'),
    expect: QuantitySchema,
    op,
    value,
    seconds: z.number().positive().max(600),
  }),
]);

/** A check: `value` can be "$name" to compare with a saved value. */
export const ExpectStepSchema = z.strictObject({ expect: QuantitySchema, op, value });

/** Remembers a quantity as `$as` for later checks. */
export const SaveStepSchema = z.strictObject({
  save: QuantitySchema,
  as: z.string().regex(/^[a-z][a-zA-Z0-9]*$/),
});

export const StepSchema = z.union([DoStepSchema, ExpectStepSchema, SaveStepSchema]);
export type Step = z.infer<typeof StepSchema>;

export const ScenarioSchema = z.strictObject({
  name: z.string().min(1).max(120),
  seed: z.int().min(0).max(0xffffffff).optional(),
  steps: z.array(StepSchema).min(1).max(200),
});
export type Scenario = z.infer<typeof ScenarioSchema>;
