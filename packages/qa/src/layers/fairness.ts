/**
 * QA layer 4, win and fairness. Checks the game can be won, and isn't over in seconds:
 *
 * - static checks from the manifest (enough targets, platformer reachability, runner obstacles);
 * - a cheats-on run (invincible, teleporting to targets) must win: if it can't, nobody can. A
 *   "just play" game (no winning) must instead still be going when the run ends;
 * - cheats-off bot runs on several seeds: if most are lost within seconds, or none makes any
 *   progress, the game is unfair for a kid.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser } from 'playwright';
import type { GameManifest } from '@sparkplay/spec';
import { runBot, type BotOptions, type BotRun, type BotStyle } from '../bots/browser-bot.js';
import { runCheatWin, type CheatPlan, type CheatRun } from '../bots/cheat-page-bot.js';
import { openGame } from '../browser-session.js';
import { staticFairness } from '../fairness/static-fairness.js';
import { escapeCheck } from '../fairness/escape.js';
import { gameRoles } from '../game-roles.js';
import type { QaFailure } from '../report.js';
import type { Layer, QaContext } from './layer.js';
import { MAX_ENTITIES, saveReplay } from './play.js';

/**
 * When every cheats-off run is lost before this many game seconds, the game is "over in
 * seconds". Every run (not most) must be that quick: good but hard games vary from run to run
 * (Dragon Star Dash's bot loses after 8-19 s), broken ones lose the same way each time.
 */
export const OVER_IN_SECONDS = 10;
/** Won with no input within this many seconds: the game wins itself. */
export const WON_BY_ITSELF_SECONDS = 3;
/** Cheats-off seeds (seed 1 comes from the play layer when it ran). */
export const FAIR_SEEDS = [1, 3, 4] as const;
/** Game seconds per extra cheats-off run. */
export const FAIR_RUN_SECONDS = 30;
/** Game seconds the cheats-on bot plays a "just play" scene: it must still be going after them. */
export const JUST_PLAY_SECONDS = 20;

const fail = (
  severity: QaFailure['severity'],
  message: string,
  suspectedArea: string,
  replay?: QaFailure['replay'],
): QaFailure => ({
  layer: 'fairness',
  severity,
  message,
  suspectedArea,
  ...(replay && { replay }),
});

/** What the cheats-on bot needs, from the manifest. */
export function cheatPlan(manifest: GameManifest, seed = 1): CheatPlan {
  const display = {
    width: manifest.display?.width ?? 720,
    height: manifest.display?.height ?? 1280,
  };
  const wins = manifest.scenes.map((s) => {
    const w = s.win ?? manifest.rules.win;
    switch (w.type) {
      case 'collect':
      case 'defeat':
        return { type: w.type, entity: w.entity, count: w.count };
      case 'reach-goal':
        return { type: w.type, entity: w.entity };
      case 'survive':
        return { type: w.type, seconds: w.seconds };
      case 'score':
        return { type: w.type, points: w.points };
      case 'just-play':
        return { type: w.type };
    }
  });
  const blaster = manifest.entities[manifest.player]?.behaviors.some((b) => b.type === 'blaster');
  const ids = (test: (e: GameManifest['entities'][string]) => boolean) =>
    Object.entries(manifest.entities)
      .filter(([, e]) => test(e))
      .map(([id]) => id);
  // Every scene gets time for its win, generously; survive scenes take as long as they say.
  const maxSeconds = Math.min(
    900,
    wins.reduce(
      (sum, w) =>
        sum +
        (w.type === 'survive' ? w.seconds + 10 : w.type === 'just-play' ? JUST_PLAY_SECONDS : 120),
      0,
    ),
  );
  return {
    wins,
    sceneSizes: manifest.scenes.map((s) => s.size ?? display),
    collectibles: ids((e) => e.behaviors.some((b) => b.type === 'collectible')),
    shootable: blaster
      ? ids((e) =>
          e.behaviors.some(
            (b) => b.type === 'defeatable' && (b.by ?? ['stomp', 'shot']).includes('shot'),
          ),
        )
      : [],
    seed,
    maxSeconds,
  };
}

/** Did a cheats-off run get anywhere? */
export function madeProgress(run: BotRun): boolean {
  return (
    run.status === 'won' ||
    run.score > 0 ||
    run.collected > 0 ||
    run.defeated > 0 ||
    run.scenesReached > 1 ||
    run.seconds >= FAIR_RUN_SECONDS - 0.5
  );
}

export async function fairness(
  context: QaContext,
  browser?: Browser,
): Promise<{ failures: QaFailure[]; note: string }> {
  const manifest = context.manifest;
  if (!manifest) return { failures: [], note: 'no manifest' };
  const scriptsFile = join(context.gameDir, 'src', 'scripts.ts');
  const scripts = existsSync(scriptsFile) ? readFileSync(scriptsFile, 'utf8') : undefined;
  const failures = staticFairness(manifest, scripts);
  // After a danger hurts the hero, running away gets it away (walk-around games with lives).
  failures.push(...(await escapeCheck(manifest)));

  // A game already spawning out of control (play layer) can't be judged for fairness.
  if (context.botRuns?.some((r) => r.maxEntities > MAX_ENTITIES))
    return { failures, note: 'skipped: entities spawn out of control (see play)' };
  const session = await openGame(context, browser);
  try {
    if (!session.started) return { failures, note: "the game didn't start" };
    const page = session.page;

    // Cheats on: the win must trigger (or, in a "just play" scene, the game must keep going).
    const plan = cheatPlan(manifest);
    const cheat: CheatRun = await page.evaluate(runCheatWin, plan);
    // In a sneak peek, winning the level ends the peek ("level-done").
    const won =
      cheat.status === 'won' ||
      (cheat.status === 'peek-over' && cheat.peekEndReason === 'level-done');
    const justPlay = plan.wins[cheat.scenesReached - 1]?.type === 'just-play';
    if (won) {
      // The win triggers.
    } else if (justPlay && (cheat.status === 'playing' || cheat.status === 'peek-over')) {
      // No winning: reaching the "just play" scene and still playing (or the peek's time ending
      // there) is what it should do.
    } else if (cheat.status === 'peek-over') {
      // A sneak peek stops at its time limit; a peek the kid can't win in time is a weak taste,
      // not a broken game.
      failures.push(
        fail(
          'minor',
          `The sneak peek ended after ${cheat.seconds.toFixed(0)} s, before even a cheating bot could win: kids won't see the win in the peek.`,
          'src/manifest.json (rules.win)',
        ),
      );
    } else {
      const asRun = {
        seed: cheat.seed,
        seconds: cheat.seconds,
        inputLog: cheat.inputLog,
      } as BotRun;
      const where =
        manifest.scenes.length > 1
          ? ` (stuck in scene ${cheat.scenesReached} of ${manifest.scenes.length})`
          : '';
      const why = justPlay
        ? `it was lost (${String(cheat.loseReason)}) after ${cheat.seconds.toFixed(0)} s, though the game has no winning and the bot couldn't be hurt`
        : cheat.loseReason === 'time-up'
          ? `time ran out after ${cheat.seconds.toFixed(0)} s: the time limit (${String(manifest.rules.timeLimit)} s) is too short for the win rule`
          : cheat.status === 'lost'
            ? `it was lost (${String(cheat.loseReason)}) after ${cheat.seconds.toFixed(0)} s`
            : `it was still not won after ${cheat.seconds.toFixed(0)} s`;
      failures.push(
        fail(
          'blocker',
          justPlay
            ? `Even with cheats (invincible) the "just play" game didn't keep going: ${why}${where}.`
            : `Even with cheats (invincible, teleporting to each target) the game couldn't be won: ${why}${where}.`,
          'src/manifest.json (rules.win, rules.timeLimit, spawns)',
          saveReplay(context, asRun, 'fairness-cheats'),
        ),
      );
    }

    // No input at all: the game shouldn't win itself.
    const idleOptions: BotOptions = {
      style: 'idle',
      seed: 1,
      seconds: WON_BY_ITSELF_SECONDS,
      invincible: false,
      roles: gameRoles(manifest),
    };
    const idle = await page.evaluate(runBot, idleOptions);
    if (idle.status === 'won') {
      failures.push(
        fail(
          'major',
          `The game is won without doing anything (after ${idle.seconds.toFixed(1)} s with no input). Check the win rule and what touches the player at the start.`,
          'src/manifest.json (rules.win, spawn points)',
          saveReplay(context, idle, 'fairness-won-by-itself'),
        ),
      );
    }

    // Cheats off: a kid should get somewhere, and not lose within seconds.
    const roles = gameRoles(manifest);
    const style: BotStyle = roles.movement ?? 'idle';
    const runs: BotRun[] = [];
    // The play layer's seed-1 run is its real (cheats-off) one.
    const fromPlay = context.botRuns?.find((r) => r.seed === 1);
    for (const seed of FAIR_SEEDS) {
      if (seed === 1 && fromPlay) {
        runs.push(fromPlay);
        continue;
      }
      runs.push(
        await page.evaluate(runBot, {
          style,
          seed,
          seconds: FAIR_RUN_SECONDS,
          invincible: false,
          roles,
        }),
      );
    }
    const quick = runs.filter((r) => r.status === 'lost' && r.seconds < OVER_IN_SECONDS);
    if (quick.length === runs.length) {
      failures.push(
        fail(
          'major',
          `The game is over in seconds: the bot lost after ${quick.map((r) => `${r.seconds.toFixed(1)} s`).join(', ')} (every try${quick[0]?.loseReason ? `, ${quick[0].loseReason}` : ''}). Make it easier without changing the kid's rules (keep the lives, goal and hazards the spec asks for): a safe start, more room between dangers, slower or fewer moving dangers, or lower jumps.`,
          'src/manifest.json (rules, hazards, enemy speeds, spawn points)',
          saveReplay(context, quick[0]!, 'fairness-quick-loss'),
        ),
      );
    } else if (style !== 'idle' && !runs.some(madeProgress)) {
      failures.push(
        fail(
          'major',
          `The bot made no progress in ${runs.length} tries (no score, nothing collected or defeated, no next scene).`,
          'src/manifest.json (rules, level layout)',
          saveReplay(context, runs[0]!, 'fairness-no-progress'),
        ),
      );
    }
    writeFileSync(
      join(context.workDir, 'fairness.json'),
      JSON.stringify(
        {
          cheat: { ...cheat, inputLog: `${cheat.inputLog.length} entries` },
          runs: runs.map((r) => ({ ...r, inputLog: `${r.inputLog.length} entries` })),
        },
        null,
        2,
      ),
    );
    const note =
      `cheats: ${cheat.status} after ${cheat.seconds.toFixed(0)}s; ` +
      runs.map((r) => `seed ${r.seed}: ${r.status} after ${r.seconds.toFixed(0)}s`).join(', ');
    return { failures, note };
  } finally {
    await session.close();
  }
}

export const fairnessLayer: Layer = {
  name: 'fairness',
  after: ['play'],
  run: (context) => fairness(context),
};
