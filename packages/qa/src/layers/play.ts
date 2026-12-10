/**
 * QA layer 3, play. 3a: a generic bot for the game's movement style plays it (once for real,
 * once invincible to explore further). It fails the game on crashes, impossible positions,
 * runaway entity counts, or a player the bot can't move. Runs are kept for the fairness layer.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { runBot, type BotOptions, type BotRun, type BotStyle } from '../bots/browser-bot.js';
import { runFuzz, type FuzzRound } from '../bots/fuzz.js';
import { openGame } from '../browser-session.js';
import { loadScenarios } from '../scenarios/load.js';
import { runScenario, type ScenarioResult } from '../scenarios/run-scenario.js';
import {
  levelChecks,
  ruleCheckFor,
  ruleCheckResult,
  ruleCheckScenario,
  runnable,
  type LevelCheck,
  type RuleCheckResult,
} from '../scenarios/rule-check.js';
import type { Scenario } from '../scenarios/schema.js';
import {
  levelsHarder,
  loadPromises,
  outrun,
  promiseRunInput,
  type PromiseResult,
} from '../scenarios/promises.js';
import { runPromise, type PromiseRunInput } from '../scenarios/run-promise.js';
import { spawnGaps } from '../scenarios/spawn-waits.js';
import { gameRoles } from '../game-roles.js';
import type { QaFailure } from '../report.js';
import type { Layer, QaContext } from './layer.js';
import { areaOf, groupErrors } from './smoke.js';

/** More entities than this at once means something is spawning out of control. */
export const MAX_ENTITIES = 1500;

const fail = (
  severity: QaFailure['severity'],
  message: string,
  suspectedArea: string,
  replay?: QaFailure['replay'],
): QaFailure => ({
  layer: 'play',
  severity,
  message,
  suspectedArea,
  ...(replay && { replay }),
});

/** Saves a bot run's input log so a failure can be replayed; returns the replay reference. */
export function saveReplay(context: QaContext, run: BotRun, name: string): QaFailure['replay'] {
  const dir = join(context.workDir, 'replays');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${name}.json`);
  writeFileSync(
    file,
    JSON.stringify(
      {
        gameId: context.gameId,
        seed: run.seed,
        steps: Math.round(run.seconds * 60),
        inputLog: run.inputLog,
      },
      null,
      2,
    ),
  );
  return { seed: run.seed, inputLog: file };
}

/** Seconds of random-input fuzzing per QA run (game time). */
export const FUZZ_SECONDS = 60;

/** Layer 3b: random inputs; any error, impossible position or runaway spawning is a failure. */
export async function fuzz(
  context: QaContext,
  page: import('playwright').Page,
  seconds: number,
): Promise<QaFailure[]> {
  const manifest = context.manifest;
  const screen = {
    width: manifest?.display?.width ?? 720,
    height: manifest?.display?.height ?? 1280,
  };
  const rounds: FuzzRound[] = await page.evaluate(runFuzz, {
    fuzzSeed: 7,
    gameSeed: 1000,
    seconds,
    screen,
  });
  const failures: QaFailure[] = [];
  rounds.forEach((round, i) => {
    const asRun = {
      seed: round.gameSeed,
      seconds: round.seconds,
      inputLog: round.inputLog,
    } as BotRun;
    const replay = () => saveReplay(context, asRun, `fuzz-${i}`);
    for (const { message, count } of groupErrors(round.errors)) {
      failures.push(
        fail(
          message.startsWith('Uncaught') ? 'blocker' : 'major',
          `Error under random input: ${message}${count > 1 ? ` (${count} times)` : ''}`,
          areaOf(message),
          replay(),
        ),
      );
    }
    if (round.badPosition)
      failures.push(
        fail(
          'blocker',
          `Random input put the player at an impossible position ${round.badPosition}.`,
          'movement / physics',
          replay(),
        ),
      );
    if (round.maxEntities > MAX_ENTITIES)
      failures.push(
        fail(
          'major',
          `Random input led to ${round.maxEntities} entities at once.`,
          'spawner / waves / shoot / scripts',
          replay(),
        ),
      );
  });
  writeFileSync(
    join(context.workDir, 'fuzz.json'),
    JSON.stringify(
      rounds.map((r) => ({ ...r, inputLog: `${r.inputLog.length} entries` })),
      null,
      2,
    ),
  );
  return failures;
}

/** A scenario whose last status check expects a win: it tests how the game is won. */
export function isWinScenario(scenario: Scenario): boolean {
  const checks = scenario.steps.filter((s) => 'expect' in s && s.expect === 'status');
  const last = checks.at(-1);
  return last !== undefined && 'value' in last && last.value === 'won';
}

/**
 * Layer 3c: the rule check (plain code, from the win rule), then the game's `scenarios/*.json`.
 * Once the rule check or a bot has won the game the way its rules say, a model-written win
 * scenario that still fails is advice, not a failure: its guess about the game was wrong, and
 * the builder can't change it.
 */
export async function scenarios(
  context: QaContext,
  page: import('playwright').Page,
): Promise<QaFailure[]> {
  const loaded = loadScenarios(context.gameDir);
  const failures: QaFailure[] = loaded.invalid.map(({ file, errors }) =>
    fail('major', `Scenario file ${file} is invalid: ${errors.join('; ')}`, `scenarios/${file}`),
  );
  const check = context.manifest
    ? ruleCheckFor(context.manifest, spawnGaps(context.manifest))
    : undefined;
  let rule: RuleCheckResult | undefined;
  if (check) {
    const run = await page.evaluate(
      runScenario,
      ruleCheckScenario(check, context.manifest!, spawnGaps(context.manifest)),
    );
    rule = ruleCheckResult(check, run);
    writeFileSync(
      join(context.workDir, 'rule-check.json'),
      JSON.stringify({ ...rule, inputLog: `${rule.inputLog.length} entries` }, null, 2),
    );
    if (rule.pass === false) {
      const run = { seed: rule.seed, seconds: rule.steps / 60, inputLog: rule.inputLog } as BotRun;
      failures.push(
        fail(
          'major',
          `The game doesn't end the way its rules say (${check.name}): ${rule.message}`,
          'src/manifest.json (rules, spawns) and src/scripts.ts',
          saveReplay(context, run, 'rule-check'),
        ),
      );
    }
  }
  failures.push(...(await promises(context, page, rule)));
  const botWon = (context.botRuns ?? []).some(
    (r) => r.status === 'won' || (r.status === 'peek-over' && r.peekEndReason === 'level-done'),
  );
  const winnable = rule?.pass === true || botWon;
  const results: ScenarioResult[] = [];
  for (const { file, scenario } of loaded.scenarios) {
    // Waits for new spawned copies get at least the spawner's time (see spawn-waits.ts).
    const result = await page.evaluate(runScenario, runnable(scenario, context.manifest));
    results.push(result);
    if (!result.pass) {
      const run = {
        seed: result.seed,
        seconds: result.steps / 60,
        inputLog: result.inputLog,
      } as BotRun;
      // A test QA's writer guessed from the spec is advice (Stage 2, docs/qa/stage-2-plan.md):
      // the promises it could get wrong are checked in plain code (the rule check and
      // promises.json), and its guesses failed working games far more often than they caught
      // bugs. Hand-written scenarios (reference games) still fail the game.
      const advice = /^spec-\d+\.json(#\d+)?$/.test(file);
      failures.push(
        fail(
          advice ? 'minor' : 'major',
          `Scenario "${scenario.name}" failed at step ${String(result.failedStep)}: ${result.message ?? ''}${
            advice
              ? winnable && isWinScenario(scenario)
                ? ` (advice only: QA's ${rule?.pass ? 'rule check' : 'bot'} won the game the way its rules say, so this written test likely guessed wrong)`
                : " (advice only: a test QA's writer guessed from the spec, worth a look but not a failure)"
              : ''
          }`,
          `scenarios/${file}`,
          saveReplay(context, run, `scenario-${file.replace(/[^a-z0-9]+/gi, '-')}`),
        ),
      );
    }
  }
  writeFileSync(
    join(context.workDir, 'scenarios.json'),
    JSON.stringify(
      results.map((r) => ({ ...r, inputLog: `${r.inputLog.length} entries` })),
      null,
      2,
    ),
  );
  return failures;
}

/**
 * Layer 3c, the design's promises in their fixed form (`promises.json`, written by the build
 * loop from the Game Director's design), each played in plain code. A promise seen broken is a
 * major failure naming it; one that couldn't be tried (the thing never came, the game ended
 * first) is only noted in `promises.json` in the work folder, never a failure.
 */
export async function promises(
  context: QaContext,
  page: import('playwright').Page,
  rule: RuleCheckResult | undefined,
): Promise<QaFailure[]> {
  const manifest = context.manifest;
  const loaded = loadPromises(context.gameDir);
  const failures: QaFailure[] = [];
  if (loaded.error)
    failures.push(
      fail(
        'major',
        `promises.json can't be read: ${loaded.error}`,
        'promises.json (the build loop)',
      ),
    );
  if (!manifest || loaded.promises.length === 0) return failures;
  // A thing that first appears in a later level is tried there: the rule check's way through
  // the levels before it is recorded once per level and replayed at each start of the check.
  const gaps = spawnGaps(manifest);
  const routes = new Map<number, PromiseRunInput['route'] | string>();
  const recordRoute = async (level: number): Promise<PromiseRunInput['route'] | string> => {
    const before = levelChecks(manifest, gaps).slice(0, level);
    const blocked = before.indexOf(null);
    if (blocked !== -1)
      return `QA can't finish level ${blocked + 1} by itself (its win is about defeating or score)`;
    const check = { name: '', levels: before as LevelCheck[], complete: false };
    const run = await page.evaluate(runScenario, ruleCheckScenario(check, manifest, gaps));
    if (!run.pass) return `QA couldn't get there: ${lower(run.message ?? 'the levels before it')}`;
    return { steps: run.steps, inputLog: run.inputLog };
  };
  const results: PromiseResult[] = [];
  for (const promise of loaded.promises) {
    const check = promise.check;
    if (check.type === 'win') {
      // The rule check plays the win rule; its failure is already reported.
      results.push({
        ...promise,
        pass: rule ? rule.pass : null,
        message: rule?.message ?? 'The win is about defeating or score: the bots judge it.',
      });
      continue;
    }
    if (check.type === 'levels-harder' || check.type === 'outrun') {
      const found =
        check.type === 'outrun' ? outrun(manifest, check.thing) : levelsHarder(manifest);
      results.push({ ...promise, ...found });
      if (found.pass === false)
        failures.push(
          fail(
            'major',
            `The design promised "${promise.text}", but ${lower(found.message)}`,
            check.type === 'outrun'
              ? 'src/manifest.json (entities: speeds)'
              : 'src/manifest.json (scenes)',
          ),
        );
      continue;
    }
    const input = promiseRunInput(promise, manifest, loaded.promises);
    if (!input) continue;
    if (input.level > 0) {
      if (!routes.has(input.level)) routes.set(input.level, await recordRoute(input.level));
      const route = routes.get(input.level);
      if (typeof route === 'string') {
        const what = 'thing' in check ? `A ${check.thing}` : 'What costs a life';
        results.push({
          ...promise,
          pass: null,
          message: `${what} first appears in level ${input.level + 1}, and ${route}, so this couldn't be tried.`,
        });
        continue;
      }
      input.route = route;
    }
    const run = await page.evaluate(runPromise, input);
    results.push({ ...promise, ...run });
    if (run.pass === false) {
      const asRun = { seed: run.seed, seconds: run.steps / 60, inputLog: run.inputLog } as BotRun;
      failures.push(
        fail(
          'major',
          `The design promised "${promise.text}", but ${lower(run.message)}`,
          'src/manifest.json (entities, rules) and src/scripts.ts',
          saveReplay(context, asRun, `promise-${results.length}`),
        ),
      );
    }
  }
  writeFileSync(
    join(context.workDir, 'promises.json'),
    JSON.stringify(
      results.map((r) => ({
        ...r,
        inputLog: r.inputLog ? `${r.inputLog.length} entries` : undefined,
      })),
      null,
      2,
    ),
  );
  return failures;
}

const lower = (message: string) => message.charAt(0).toLowerCase() + message.slice(1);

export async function playBots(context: QaContext, browser?: Browser): Promise<QaFailure[]> {
  const manifest = context.manifest;
  if (!manifest) return [];
  const roles = gameRoles(manifest);
  const style: BotStyle = roles.movement ?? 'idle';
  const session = await openGame(context, browser);
  try {
    if (!session.started)
      return [
        fail(
          'blocker',
          "The game didn't start, so it couldn't be played.",
          areaOf(session.errors[0] ?? ''),
        ),
      ];
    const seconds = Math.min(context.budgetSeconds, 90);
    const base: Omit<BotOptions, 'seed' | 'invincible'> = { style, seconds, roles };
    const runs: BotRun[] = [];
    for (const [seed, invincible] of [
      [1, false],
      [2, true],
    ] as const) {
      runs.push(await session.page.evaluate(runBot, { ...base, seed, invincible }));
    }
    context.botRuns = runs;
    writeFileSync(
      join(context.workDir, 'play.json'),
      JSON.stringify(
        runs.map((r) => ({ ...r, inputLog: `${r.inputLog.length} entries` })),
        null,
        2,
      ),
    );

    const failures: QaFailure[] = [];
    for (const { message, count } of groupErrors(session.errors)) {
      failures.push(
        fail(
          message.startsWith('Uncaught') ? 'blocker' : 'major',
          `Error while the bot played: ${message}${count > 1 ? ` (${count} times)` : ''}`,
          areaOf(message),
          saveReplay(context, runs[0]!, 'bot-errors'),
        ),
      );
    }
    for (const run of runs) {
      const replay = () => saveReplay(context, run, `bot-${run.seed}`);
      if (run.badPosition) {
        failures.push(
          fail(
            'blocker',
            `The player ended up at an impossible position ${run.badPosition}.`,
            'movement / physics',
            replay(),
          ),
        );
      }
      if (run.maxEntities > MAX_ENTITIES) {
        failures.push(
          fail(
            'major',
            `${run.maxEntities} entities at once: something spawns out of control.`,
            'spawner / waves / shoot / scripts',
            replay(),
          ),
        );
      }
    }
    if (style !== 'idle' && runs.every((r) => r.travelled < 50 && r.status === 'playing')) {
      failures.push(
        fail(
          'major',
          `The ${style} bot couldn't move the player at all.`,
          "src/manifest.json (player's movement)",
          saveReplay(context, runs[0]!, 'bot-stuck'),
        ),
      );
    }
    // 3b: random inputs, with what's left of the budget.
    const fuzzSeconds = Math.min(FUZZ_SECONDS, context.budgetSeconds);
    if (fuzzSeconds > 0) failures.push(...(await fuzz(context, session.page, fuzzSeconds)));
    // 3c: the game's scenario tests.
    failures.push(...(await scenarios(context, session.page)));
    return failures;
  } finally {
    await session.close();
  }
}

export const playLayer: Layer = {
  name: 'play',
  async run(context) {
    const failures = await playBots(context);
    const runs = context.botRuns ?? [];
    const note = runs
      .map((r) => `seed ${r.seed}: ${r.status} after ${r.seconds.toFixed(0)}s, score ${r.score}`)
      .join('; ');
    // How often a written test (advice) disagrees with the verdict: what they still catch.
    const advice = failures.filter((f) => f.message.includes('(advice only')).length;
    return {
      failures,
      note: advice ? `${note}; ${advice} written test(s) failed as advice` : note,
    };
  },
};
