/**
 * The rule check (QA layer 3c, plain code): does the game end the way its own rules say? Built
 * from the manifest's win rule, not written by a model, and it reads the game as it plays
 * instead of predicting it: for "collect 20 stars" it keeps taking the nearest star (waiting
 * for spawned ones) until the game says 20 are collected, then expects the win. So nothing
 * the game does differently from a guess (a star under the hero, spawn timings) can fail it.
 * A game with several levels is played level by level, each by its own win rule (a scene's
 * `win`, else the game's): meeting one must move to the next level, and the last must win.
 *
 * A passing rule check (or a bot that won) settles whether the game can be won: the
 * model-written win scenarios then become advice, because the builder can't change those
 * tests and a wrong guess in one used to fail a working game three times over.
 *
 * `runRuleCheck` runs inside the page (via `page.evaluate`), so it uses only the test API.
 */
import type { GameManifest } from '@sparkplay/spec';

/** One level's part of a rule check: how that level is won (its own win rule, else the game's). */
export interface LevelCheck {
  /** What it proves, in words ("reaching the flag"). */
  name: string;
  kind: 'collect' | 'reach-goal' | 'survive';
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
    default:
      return undefined;
  }
}

/**
 * The rule check for a manifest: each level played by its own win rule (a scene's `win`, else
 * the game's). Undefined when the first level's rule is one the bots judge (defeat, score).
 */
export function ruleCheckFor(
  manifest: GameManifest,
  spawnGaps: Map<string, number>,
): RuleCheck | undefined {
  const wait = (entity?: string) => Math.max(3, (entity ? (spawnGaps.get(entity) ?? 0) : 0) + 2);
  const levels: LevelCheck[] = [];
  for (const scene of manifest.scenes) {
    const check = levelCheck(scene.win ?? manifest.rules.win, wait);
    if (!check) break;
    levels.push(check);
  }
  if (levels.length === 0) return undefined;
  const complete = levels.length === manifest.scenes.length;
  const name =
    manifest.scenes.length === 1
      ? `${levels[0]!.name} wins`
      : levels.map((l, i) => `level ${i + 1}: ${l.name}`).join('; ');
  return { name, levels, complete };
}

/** Runs a rule check in the page. Self-contained: it is serialised into the browser. */
export function runRuleCheck(check: RuleCheck): RuleCheckResult {
  const spark = window.__spark;
  const seed = 1;
  spark.setTimeScale(0);
  spark.restart(seed);
  spark.sendInput({});
  spark.setCheat('invincible', true);
  spark.step(1);
  const done = (pass: boolean | null, message: string): RuleCheckResult => ({
    name: check.name,
    pass,
    message,
    seed,
    steps: spark.getState().step,
    inputLog: spark.getInputLog(),
  });
  const many = check.levels.length > 1 || !check.complete;

  for (let index = 0; index < check.levels.length; index++) {
    const level = check.levels[index]!;
    const where = many ? `Level ${index + 1}: ` : '';
    const last = index === check.levels.length - 1 && check.complete;
    const levelStart = spark.getState().step;
    /**
     * "done" once this level's rule is met: the game moved to the next level or was won (a
     * sneak peek that ended on the level's goal counts); else how the game stands.
     */
    const outcome = () => {
      const s = spark.getState();
      if (s.status === 'won') return 'done';
      if (s.status === 'peek-over') return s.peekEndReason === 'level-done' ? 'done' : 'peek-time';
      if (s.status === 'playing' && s.sceneIndex > index) return 'done';
      return s.status;
    };
    /** Steps until the level is done or `seconds` pass; returns the outcome then. */
    const settle = (seconds: number) => {
      for (let i = 0; i < seconds * 60 && outcome() === 'playing'; i += 6) spark.step(6);
      return outcome();
    };
    const instead = last ? 'being won' : `moving to level ${index + 2}`;
    const notYet = last ? "the game wasn't won" : `the game didn't move to level ${index + 2}`;
    /** null when the level is done (go on to the next); else the check's result. */
    const ended = (o: string, did: string): RuleCheckResult | null =>
      o === 'done'
        ? null
        : o === 'peek-time'
          ? done(null, `${where}${did}: the sneak peek's time ran out first.`)
          : done(false, `${where}${did}: the game ended "${o}" instead of ${instead}.`);

    let result: RuleCheckResult | null = null;
    if (level.kind === 'survive') {
      const o = settle(level.seconds! + 3);
      result =
        o === 'playing'
          ? done(false, `${where}Survived ${level.seconds} s (invincible), but ${notYet}.`)
          : ended(o, `Surviving ${level.seconds} s`);
    } else {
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
        for (let i = 0; i < level.waitSeconds * 60 && copies().length === 0; i += 6) spark.step(6);
        const goal = copies()[0];
        if (!goal) return done(false, `${where}There is no ${level.entity} to reach.`);
        spark.teleport(goal.x, goal.y);
        spark.step(1);
        const o = settle(3);
        result =
          o === 'playing'
            ? done(false, `${where}Reached the ${level.entity}, but ${notYet}.`)
            : ended(o, `Reaching the ${level.entity}`);
      } else {
        // Collect: take the nearest copy until the game counts enough, waiting for spawned ones.
        const budget = levelStart + level.budgetSeconds * 60;
        let finished = false;
        while (!finished && spark.getState().step < budget) {
          const o = outcome();
          const have = spark.getState().collected[level.entity!] ?? 0;
          if (o !== 'playing') {
            result = ended(o, `Collecting ${have} ${level.entity}`);
            finished = true;
            break;
          }
          if (have >= level.count!) {
            const after = settle(3);
            result =
              after === 'playing'
                ? done(false, `${where}Collected ${have} ${level.entity}, but ${notYet}.`)
                : ended(after, `Collecting ${have} ${level.entity}`);
            finished = true;
            break;
          }
          let next = copies()[0];
          for (let i = 0; !next && i < level.waitSeconds * 60; i += 6) {
            spark.step(6);
            if (outcome() !== 'playing') break;
            next = copies()[0];
          }
          if (outcome() !== 'playing') continue;
          if (!next)
            return done(
              false,
              `${where}Collected ${have} of ${level.count} ${level.entity}, and no more appeared within ${level.waitSeconds} s.`,
            );
          spark.teleport(next.x, next.y);
          spark.step(2);
        }
        if (!finished) {
          const have = spark.getState().collected[level.entity!] ?? 0;
          return done(
            false,
            `${where}Collected only ${have} of ${level.count} ${level.entity} in ${level.budgetSeconds} s.`,
          );
        }
      }
    }
    if (result) return result;
    // Level done. The game is over (won, or a sneak peek's level done): nothing more to play.
    if (spark.getState().status !== 'playing') {
      return done(true, `${many ? `Level ${index + 1}` : 'The level'} done: the game was won.`);
    }
    spark.step(1);
  }
  // Every checked level moved on; the rest are judged by the bots.
  return done(
    null,
    `Levels 1-${check.levels.length} end the way their rules say; level ${check.levels.length + 1}'s rule is left to the bots.`,
  );
}
