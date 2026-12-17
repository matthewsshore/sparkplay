/**
 * The rule check (QA layer 3c, plain code): does the game end the way its own rules say? Built
 * from the manifest's win rule, not written by a model, and it reads the game as it plays
 * instead of predicting it: for "collect 20 stars" it keeps taking the nearest star (waiting
 * for spawned ones) until the game says 20 are collected, then expects the win. So nothing
 * the game does differently from a guess (a star under the hero, spawn timings) can fail it.
 * A game with several levels is played level by level, each by its own win rule (a scene's
 * `win`, else the game's): meeting one must move to the next level, and the last must win.
 * A "just play" level (no winning) must instead keep going: played invincibly for
 * `JUST_PLAY_CHECK_SECONDS`, it must neither end nor move on by itself.
 *
 * A passing rule check (or a bot that won) settles whether the game can be won: the
 * model-written win scenarios then become advice, because the builder can't change those
 * tests and a wrong guess in one used to fail a working game three times over.
 *
 * It runs as a scenario of `finishLevel` steps (one per level), so scenarios that need a later
 * level reach it the same reliable way (`run-scenario.ts` plays a level).
 */
import type { GameManifest } from '@sparkplay/spec';
import type { RunnableScenario, ScenarioResult } from './run-scenario.js';
import type { Scenario } from './schema.js';
import { spawnGaps, withSpawnWaits } from './spawn-waits.js';

/** One level's part of a rule check: how that level is won (its own win rule, else the game's). */
export interface LevelCheck {
  /** What it proves, in words ("reaching the flag"). */
  name: string;
  kind: 'collect' | 'reach-goal' | 'survive' | 'just-play';
  entity?: string;
  count?: number;
  seconds?: number;
  /** Longest wait for a new copy to appear (seconds): the slowest spawner's gap plus a margin. */
  waitSeconds: number;
  /** Most game seconds this level's check may take. */
  budgetSeconds: number;
}

export interface RuleCheck {
  /** What the check proves, in words ("collecting 20 star wins"). */
  name: string;
  /**
   * The levels in order, each with its own win rule. Meeting one moves to the next level; the
   * last one wins the game. Stops before the first level whose rule the bots judge instead
   * (defeat, score): `complete` is then false and the check can pass only as "couldn't tell".
   */
  levels: LevelCheck[];
  complete: boolean;
}

export interface RuleCheckResult {
  name: string;
  /** true: the game ended as its rules say; false: it didn't; null: couldn't tell (peek ran out). */
  pass: boolean | null;
  message: string;
  seed: number;
  steps: number;
  inputLog: unknown[];
}

type WinRule = GameManifest['rules']['win'];

/** How long the rule check plays a "just play" level (game seconds): it must still be going. */
export const JUST_PLAY_CHECK_SECONDS = 20;

function levelCheck(win: WinRule, wait: (entity?: string) => number): LevelCheck | undefined {
  switch (win.type) {
    case 'collect':
      return {
        name: `collecting ${win.count} ${win.entity}`,
        kind: 'collect',
        entity: win.entity,
        count: win.count,
        waitSeconds: wait(win.entity),
        budgetSeconds: Math.min(600, 30 + win.count * (wait(win.entity) + 1)),
      };
    case 'reach-goal':
      return {
        name: `reaching the ${win.entity}`,
        kind: 'reach-goal',
        entity: win.entity,
        waitSeconds: wait(win.entity),
        budgetSeconds: 60,
      };
    case 'survive':
      return {
        name: `surviving ${win.seconds} s`,
        kind: 'survive',
        seconds: win.seconds,
        waitSeconds: 3,
        budgetSeconds: win.seconds + 10,
      };
    case 'just-play':
      return {
        name: 'playing on with no winning',
        kind: 'just-play',
        seconds: JUST_PLAY_CHECK_SECONDS,
        waitSeconds: 3,
        budgetSeconds: JUST_PLAY_CHECK_SECONDS + 5,
      };
    default:
      return undefined;
  }
}

/** How each level is won, in order: null for a level whose rule the bots judge (defeat, score). */
export function levelChecks(
  manifest: GameManifest,
  spawnGaps: Map<string, number>,
): (LevelCheck | null)[] {
  const wait = (entity?: string) => Math.max(3, (entity ? (spawnGaps.get(entity) ?? 0) : 0) + 2);
  return manifest.scenes.map((scene) => levelCheck(scene.win ?? manifest.rules.win, wait) ?? null);
}

/**
 * The rule check for a manifest: each level played by its own win rule (a scene's `win`, else
 * the game's). Undefined when the first level's rule is one the bots judge (defeat, score). It
 * stops at a "just play" level: nothing but a script moves on from one.
 */
export function ruleCheckFor(
  manifest: GameManifest,
  spawnGaps: Map<string, number>,
): RuleCheck | undefined {
  const all = levelChecks(manifest, spawnGaps);
  const firstUnchecked = all.indexOf(null);
  let levels = (firstUnchecked === -1 ? all : all.slice(0, firstUnchecked)) as LevelCheck[];
  let complete = firstUnchecked === -1;
  const justPlay = levels.findIndex((l) => l.kind === 'just-play');
  if (justPlay !== -1) {
    complete = justPlay === all.length - 1;
    levels = levels.slice(0, justPlay + 1);
  }
  if (levels.length === 0) return undefined;
  const name =
    manifest.scenes.length === 1
      ? levels[0]!.kind === 'just-play'
        ? 'the game keeps going (no winning)'
        : `${levels[0]!.name} wins`
      : levels.map((l, i) => `level ${i + 1}: ${l.name}`).join('; ');
  return { name, levels, complete };
}

/** The scenario with each `finishLevel` step told how every level is won. */
export function withLevels(
  scenario: Scenario,
  manifest: GameManifest | undefined,
  spawnGaps: Map<string, number>,
): RunnableScenario {
  if (!manifest || !scenario.steps.some((s) => 'do' in s && s.do === 'finishLevel'))
    return scenario;
  const levels = levelChecks(manifest, spawnGaps);
  return {
    ...scenario,
    steps: scenario.steps.map((s) => ('do' in s && s.do === 'finishLevel' ? { ...s, levels } : s)),
  };
}

/** A scenario ready to run: spawn waits stretched, and `finishLevel` told how levels are won. */
export function runnable(scenario: Scenario, manifest: GameManifest | undefined): RunnableScenario {
  return withLevels(withSpawnWaits(scenario, manifest), manifest, spawnGaps(manifest));
}

/** The rule check as a scenario: invincible, then finish each checked level in turn. */
export function ruleCheckScenario(
  check: RuleCheck,
  manifest: GameManifest,
  spawnGaps: Map<string, number>,
): RunnableScenario {
  return withLevels(
    {
      name: check.name,
      seed: 1,
      steps: [
        { do: 'cheat', invincible: true },
        ...check.levels.map(() => ({ do: 'finishLevel' as const })),
      ],
    },
    manifest,
    spawnGaps,
  );
}

/** What the rule check's scenario run means. */
export function ruleCheckResult(check: RuleCheck, run: ScenarioResult): RuleCheckResult {
  const base = { name: check.name, seed: run.seed, steps: run.steps, inputLog: run.inputLog };
  if (run.undecided) return { ...base, pass: null, message: run.message ?? '' };
  if (!run.pass) return { ...base, pass: false, message: run.message ?? '' };
  const justPlay = check.levels[check.levels.length - 1]?.kind === 'just-play';
  if (check.complete && justPlay)
    return {
      ...base,
      pass: true,
      message:
        check.levels.length === 1
          ? 'The game has no winning and kept going, as its rules say.'
          : 'Every level ended the way its rules say, and the last one (no winning) kept going.',
    };
  return check.complete
    ? { ...base, pass: true, message: 'Every level ended the way its rules say: the game was won.' }
    : {
        ...base,
        pass: null,
        message: `Levels 1-${check.levels.length} end the way their rules say; level ${check.levels.length + 1}'s rule is left to the bots.`,
      };
}
