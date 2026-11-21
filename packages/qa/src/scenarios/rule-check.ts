/**
 * The rule check (QA layer 3c, plain code): does the game end the way its own rules say? Built
 * from the manifest's win rule, not written by a model, and it reads the game as it plays
 * instead of predicting it: for "collect 20 stars" it keeps taking the nearest star (waiting
 * for spawned ones) until the game says 20 are collected, then expects the win. So nothing
 * the game does differently from a guess (a star under the hero, spawn timings) can fail it.
 *
 * A passing rule check (or a bot that won) settles whether the game can be won: the
 * model-written win scenarios then become advice, because the builder can't change those
 * tests and a wrong guess in one used to fail a working game three times over.
 *
 * `runRuleCheck` runs inside the page (via `page.evaluate`), so it uses only the test API.
 */
import type { GameManifest } from '@sparkplay/spec';

export interface RuleCheck {
  /** What the check proves, in words ("collecting 20 star wins"). */
  name: string;
  kind: 'collect' | 'reach-goal' | 'survive';
  entity?: string;
  count?: number;
  seconds?: number;
  /** Longest wait for a new copy to appear (seconds): the slowest spawner's gap plus a margin. */
  waitSeconds: number;
  /** Most game seconds the whole check may take. */
  budgetSeconds: number;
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

/** The rule check for a manifest's win rule, or undefined for rules the bots judge (defeat, score). */
export function ruleCheckFor(
  manifest: GameManifest,
  spawnGaps: Map<string, number>,
): RuleCheck | undefined {
  const win = manifest.rules.win;
  const wait = (entity?: string) => Math.max(3, (entity ? (spawnGaps.get(entity) ?? 0) : 0) + 2);
  switch (win.type) {
    case 'collect':
      return {
        name: `collecting ${win.count} ${win.entity} wins`,
        kind: 'collect',
        entity: win.entity,
        count: win.count,
        waitSeconds: wait(win.entity),
        budgetSeconds: Math.min(600, 30 + win.count * (wait(win.entity) + 1)),
      };
    case 'reach-goal':
      return {
        name: `reaching the ${win.entity} wins`,
        kind: 'reach-goal',
        entity: win.entity,
        waitSeconds: wait(win.entity),
        budgetSeconds: 60,
      };
    case 'survive':
      return {
        name: `surviving ${win.seconds} s wins`,
        kind: 'survive',
        seconds: win.seconds,
        waitSeconds: 3,
        budgetSeconds: win.seconds + 10,
      };
    default:
      return undefined;
  }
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
  const budget = check.budgetSeconds * 60;
  const done = (pass: boolean | null, message: string): RuleCheckResult => ({
    name: check.name,
    pass,
    message,
    seed,
    steps: spark.getState().step,
    inputLog: spark.getInputLog(),
  });
  /** "won", or how else the game stands; a sneak peek that ended on the level's goal is a win. */
  const outcome = () => {
    const s = spark.getState();
    if (s.status === 'won') return 'won';
    if (s.status === 'peek-over') return s.peekEndReason === 'level-done' ? 'won' : 'peek-time';
    return s.status;
  };
  /** Steps until the game is won or `seconds` pass; returns the outcome then. */
  const settle = (seconds: number) => {
    for (let i = 0; i < seconds * 60 && outcome() === 'playing'; i += 6) spark.step(6);
    return outcome();
  };
  const ended = (o: string, what: string): RuleCheckResult =>
    o === 'won'
      ? done(true, `${what}: the game was won.`)
      : o === 'peek-time'
        ? done(null, `${what}: the sneak peek's time ran out first.`)
        : done(false, `${what}: the game ended "${o}" instead of being won.`);

  if (check.kind === 'survive') {
    const o = settle(check.seconds! + 3);
    return o === 'playing'
      ? done(false, `Survived ${check.seconds} s (invincible), but the game wasn't won.`)
      : ended(o, `Surviving ${check.seconds} s`);
  }

  const copies = () => {
    const s = spark.getState();
    const p = s.player;
    return s.entities
      .filter((e) => e.entity === check.entity)
      .sort((a, b) =>
        p ? Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y) : 0,
      );
  };

  if (check.kind === 'reach-goal') {
    for (let i = 0; i < check.waitSeconds * 60 && copies().length === 0; i += 6) spark.step(6);
    const goal = copies()[0];
    if (!goal) return done(false, `There is no ${check.entity} to reach.`);
    spark.teleport(goal.x, goal.y);
    spark.step(1);
    const o = settle(3);
    return o === 'playing'
      ? done(false, `Reached the ${check.entity}, but the game wasn't won.`)
      : ended(o, `Reaching the ${check.entity}`);
  }

  // Collect: take the nearest copy until the game counts enough, waiting for spawned ones.
  while (spark.getState().step < budget) {
    const o = outcome();
    const have = spark.getState().collected[check.entity!] ?? 0;
    if (o !== 'playing') return ended(o, `Collecting ${have} ${check.entity}`);
    if (have >= check.count!) {
      const after = settle(3);
      return after === 'playing'
        ? done(false, `Collected ${have} ${check.entity}, but the game wasn't won.`)
        : ended(after, `Collecting ${have} ${check.entity}`);
    }
    let next = copies()[0];
    for (let i = 0; !next && i < check.waitSeconds * 60; i += 6) {
      spark.step(6);
      if (outcome() !== 'playing') break;
      next = copies()[0];
    }
    if (outcome() !== 'playing') continue;
    if (!next)
      return done(
        false,
        `Collected ${have} of ${check.count} ${check.entity}, and no more appeared within ${check.waitSeconds} s.`,
      );
    spark.teleport(next.x, next.y);
    spark.step(2);
  }
  const have = spark.getState().collected[check.entity!] ?? 0;
  return done(
    false,
    `Collected only ${have} of ${check.count} ${check.entity} in ${check.budgetSeconds} s.`,
  );
}
