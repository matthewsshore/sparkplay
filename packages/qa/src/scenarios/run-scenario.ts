/// <reference path="../spark-window.d.ts" />
/**
 * Runs one scenario inside the game page through `window.__spark`. Self-contained (Playwright
 * sends the source to the page): no imports or outside helpers.
 */
import type { InputLogEntry } from '@sparkplay/sdk/headless';
import type { LevelCheck } from './rule-check.js';
import type { Scenario } from './schema.js';

export interface ScenarioResult {
  name: string;
  pass: boolean;
  /** A `finishLevel` couldn't tell: a sneak peek's time ran out first. */
  undecided?: boolean;
  /** Index of the failed step, and why. */
  failedStep?: number;
  message?: string;
  seed: number;
  steps: number;
  inputLog: InputLogEntry[];
}

/**
 * A scenario as run: each `finishLevel` step carries how every level is won (`withLevels` adds
 * them from the manifest; null for a level whose rule the bots judge).
 */
export type RunnableScenario = Omit<Scenario, 'steps'> & {
  steps: (Scenario['steps'][number] & { levels?: (LevelCheck | null)[] })[];
};

export function runScenario(scenario: RunnableScenario): ScenarioResult {
  const spark = window.__spark;
  const seed = scenario.seed ?? 1;
  spark.setTimeScale(0);
  spark.restart(seed);
  spark.sendInput({});
  const saved: Record<string, unknown> = {};

  const read = (quantity: string): unknown => {
    const s = spark.getState();
    const [kind, name] = quantity.split('.') as [string, string | undefined];
    switch (kind) {
      case 'player':
        return s.player ? s.player[name as 'x' | 'y'] : null;
      case 'count':
        return s.entities.filter((e) => e.entity === name).length;
      case 'collected':
        return s.collected[name!] ?? 0;
      case 'defeated':
        return s.defeated[name!] ?? 0;
      case 'powerUps':
        return (s.powerUps as Record<string, number | undefined>)[name!] ?? 0;
      case 'status':
        // In a sneak peek, winning the level ends the peek: it reads as a win.
        return s.status === 'peek-over' && s.peekEndReason === 'level-done' ? 'won' : s.status;
      default:
        return (s as unknown as Record<string, unknown>)[kind];
    }
  };
  // Positions are compared within 2 px for == and !=: a hero standing still can settle by a
  // pixel, and an exact match was a false failure on a real game.
  const NEAR = 2;
  const compare = (actual: unknown, op: string, expected: unknown, quantity = ''): boolean => {
    if (
      (quantity === 'player.x' || quantity === 'player.y') &&
      typeof actual === 'number' &&
      typeof expected === 'number' &&
      (op === '==' || op === '!=')
    )
      return Math.abs(actual - expected) <= NEAR === (op === '==');
    switch (op) {
      case '==':
        return actual === expected;
      case '!=':
        return actual !== expected;
      case '>':
        return (actual as number) > (expected as number);
      case '>=':
        return (actual as number) >= (expected as number);
      case '<':
        return (actual as number) < (expected as number);
      default:
        return (actual as number) <= (expected as number);
    }
  };
  const resolve = (v: unknown) =>
    typeof v === 'string' && v.startsWith('$') ? saved[v.slice(1)] : v;
  const done = (
    pass: boolean,
    failedStep?: number,
    message?: string,
    undecided?: boolean,
  ): ScenarioResult => ({
    name: scenario.name,
    pass,
    ...(undecided && { undecided }),
    ...(failedStep !== undefined && { failedStep }),
    ...(message !== undefined && { message }),
    seed,
    steps: spark.getState().step,
    inputLog: spark.getInputLog(),
  });

  /**
   * The next step at or after `from` that checks how the game ended (status won, lost...), or
   * -1. Checks that the game is still "playing" don't count: an ended game can't pass them.
   */
  const nextEndCheck = (from: number) =>
    scenario.steps.findIndex(
      (s, k) => k >= from && 'expect' in s && s.expect === 'status' && s.value !== 'playing',
    );

  /**
   * Plays level `index` by its win rule until the game moves to the next level or is won (a
   * sneak peek that ended on the level's goal counts). Returns null then; else what went wrong.
   * It reads the game as it plays instead of predicting it: "collect 20" keeps taking the
   * nearest copy (waiting for spawned ones) until the game moves on.
   */
  const playLevel = (
    level: LevelCheck,
    index: number,
    last: boolean,
  ): { message: string; undecided?: boolean } | null => {
    const levelStart = spark.getState().step;
    const outcome = () => {
      const s = spark.getState();
      if (s.status === 'won') return 'done';
      if (s.status === 'peek-over') return s.peekEndReason === 'level-done' ? 'done' : 'peek-time';
      if (s.status === 'playing' && s.sceneIndex > index) return 'done';
      return s.status;
    };
    const settle = (seconds: number) => {
      for (let n = 0; n < seconds * 60 && outcome() === 'playing'; n += 6) spark.step(6);
      return outcome();
    };
    const notYet = last ? "the game wasn't won" : `the game didn't move to level ${index + 2}`;
    const instead = last ? 'being won' : `moving to level ${index + 2}`;
    const ended = (o: string, did: string) =>
      o === 'done'
        ? null
        : o === 'peek-time'
          ? { message: `${did}: the sneak peek's time ran out first.`, undecided: true }
          : { message: `${did}: the game ended "${o}" instead of ${instead}.` };

    if (level.kind === 'just-play') {
      // No winning: played invincibly, the level must keep going (a script may still end it).
      const o = settle(level.seconds!);
      if (o === 'playing' || o === 'done' || o === 'peek-time') return null;
      return {
        message: `The game has no winning and should keep going, but it ended "${o}" within ${level.seconds} s (invincible).`,
      };
    }
    if (level.kind === 'survive') {
      const o = settle(level.seconds! + 3);
      return o === 'playing'
        ? { message: `Survived ${level.seconds} s (invincible), but ${notYet}.` }
        : ended(o, `Surviving ${level.seconds} s`);
    }
    const copies = () => {
      const s = spark.getState();
      const p = s.player;
      return s.entities
        .filter((e) => e.entity === level.entity)
        .sort((a, b) =>
          p ? Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y) : 0,
        );
    };
    if (level.kind === 'reach-goal') {
      for (let n = 0; n < level.waitSeconds * 60 && copies().length === 0; n += 6) spark.step(6);
      const goal = copies()[0];
      if (!goal) return { message: `There is no ${level.entity} to reach.` };
      spark.teleport(goal.x, goal.y);
      spark.step(1);
      const o = settle(3);
      return o === 'playing'
        ? { message: `Reached the ${level.entity}, but ${notYet}.` }
        : ended(o, `Reaching the ${level.entity}`);
    }
    // Collect: take the nearest copy until the game counts enough, waiting for spawned ones.
    const budget = levelStart + level.budgetSeconds * 60;
    while (spark.getState().step < budget) {
      const o = outcome();
      const have = spark.getState().collected[level.entity!] ?? 0;
      if (o !== 'playing') return ended(o, `Collecting ${have} ${level.entity}`);
      if (have >= level.count!) {
        const after = settle(3);
        return after === 'playing'
          ? { message: `Collected ${have} ${level.entity}, but ${notYet}.` }
          : ended(after, `Collecting ${have} ${level.entity}`);
      }
      let next = copies()[0];
      for (let n = 0; !next && n < level.waitSeconds * 60; n += 6) {
        spark.step(6);
        if (outcome() !== 'playing') break;
        next = copies()[0];
      }
      if (outcome() !== 'playing') continue;
      if (!next)
        return {
          message: `Collected ${have} of ${level.count} ${level.entity}, and no more appeared within ${level.waitSeconds} s.`,
        };
      spark.teleport(next.x, next.y);
      spark.step(2);
    }
    const have = spark.getState().collected[level.entity!] ?? 0;
    return {
      message: `Collected only ${have} of ${level.count} ${level.entity} in ${level.budgetSeconds} s.`,
    };
  };

  // Games react to an action over a few frames (a touch is noticed, then a hurt or a pickup
  // lands), so a check right after an action (ACTIONS) gets up to REACT_FRAMES (one second) to
  // come true. A check that is already true passes at once; one that stays false still fails.
  // Waits clear it.
  const REACT_FRAMES = 60;
  // Finishing a level counts too: the next level starts over a few frames.
  const ACTIONS: ReadonlySet<string> = new Set([
    'teleport',
    'tap',
    'input',
    'cheat',
    'finishLevel',
  ]);
  let reacting = false;
  for (let i = 0; i < scenario.steps.length; i++) {
    // The game already ended (won sooner than the scenario counted, say: the hero started on a
    // star, a free one the scenario didn't count). Nothing else can happen in it, so skip the
    // steps in between (including counts the scenario predicted) and go straight to its check of
    // how the game ended: it passes if the game ended that way, and fails if not.
    if (read('status') !== 'playing') {
      const check = nextEndCheck(i);
      if (check > i) i = check;
    }
    const step = scenario.steps[i]!;
    try {
      if ('save' in step) {
        saved[step.as] = read(step.save);
        continue;
      }
      if ('expect' in step && !('do' in step)) {
        let actual = read(step.expect);
        const expected = resolve(step.value);
        for (
          let n = 0;
          reacting && n < REACT_FRAMES && !compare(actual, step.op, expected, step.expect);
          n++
        ) {
          spark.step(1);
          actual = read(step.expect);
        }
        if (!compare(actual, step.op, expected, step.expect)) {
          return done(
            false,
            i,
            `Expected ${step.expect} ${step.op} ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}.`,
          );
        }
        continue;
      }
      reacting = ACTIONS.has(step.do);
      switch (step.do) {
        case 'cheat':
          spark.setCheat('invincible', step.invincible);
          spark.step(1);
          break;
        case 'teleport': {
          let to: { x: number; y: number };
          if ('entity' in step.to) {
            const p = spark.getState().player;
            const name = step.to.entity;
            const copies = spark.getState().entities.filter((e) => e.entity === name);
            if (copies.length === 0) return done(false, i, `No "${name}" to teleport to.`);
            const near = p
              ? copies.sort(
                  (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
                )[0]!
              : copies[0]!;
            to = { x: near.x + (step.to.dx ?? 0), y: near.y + (step.to.dy ?? 0) };
          } else {
            to = step.to;
          }
          spark.teleport(to.x, to.y);
          spark.step(1);
          break;
        }
        case 'input':
          spark.sendInput({ actions: step.actions, pointer: step.pointer ?? null });
          break;
        case 'tap':
          spark.tap(step.x, step.y);
          spark.step(1);
          break;
        case 'wait':
          spark.step(Math.round(step.seconds * 60));
          break;
        case 'finishLevel': {
          const levels = step.levels;
          const state = spark.getState();
          const index = state.sceneIndex;
          const where = levels && levels.length > 1 ? `Level ${index + 1}: ` : '';
          if (state.status !== 'playing') {
            // Already over: nothing to finish if it was won (or a peek's level was done).
            const won =
              state.status === 'won' ||
              (state.status === 'peek-over' && state.peekEndReason === 'level-done');
            if (won) break;
            return done(false, i, `${where}The game is already over ("${state.status}").`);
          }
          const level = levels?.[index];
          if (!level)
            return done(
              false,
              i,
              levels
                ? `${where}QA can't finish this level by itself: its win is about defeating or score.`
                : "QA can't finish levels without the game's manifest.",
            );
          const wasInvincible = state.cheats.invincible;
          if (!wasInvincible) spark.setCheat('invincible', true);
          const problem = playLevel(level, index, index === levels.length - 1);
          if (!wasInvincible) spark.setCheat('invincible', false);
          if (problem) return done(false, i, `${where}${problem.message}`, problem.undecided);
          break;
        }
        case 'waitUntil': {
          const limit = Math.round(step.seconds * 60);
          let ok = false;
          for (let n = 0; n < limit && !ok; n++) {
            spark.step(1);
            ok = compare(read(step.expect), step.op, resolve(step.value), step.expect);
          }
          if (!ok) {
            return done(
              false,
              i,
              `${step.expect} never became ${step.op} ${JSON.stringify(resolve(step.value))} within ${step.seconds} s (it is ${JSON.stringify(read(step.expect))}).`,
            );
          }
          break;
        }
      }
    } catch (error) {
      return done(false, i, `Step threw: ${(error as Error).message}`);
    }
  }
  spark.sendInput({});
  return done(true);
}
