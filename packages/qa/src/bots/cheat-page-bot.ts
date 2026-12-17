/// <reference path="../spark-window.d.ts" />
/**
 * The cheats-on bot in the page (QA layer 4): invincible, teleporting to whatever the current
 * scene's win rule needs, through `window.__spark`. If even this bot can't win, the game can't
 * be won. In a "just play" scene (no winning) it collects whatever there is and the game must
 * simply keep going. Self-contained (Playwright sends the source to the page): no imports or helpers.
 * Same strategy as `winWithCheats` (headless), which is unit-tested against reference games.
 */
import type { InputLogEntry } from '@sparkplay/sdk/headless';

/** What the bot needs from the manifest (plain data, so it can go to the page). */
export interface CheatPlan {
  /** Win rule per scene. */
  wins: (
    | { type: 'collect' | 'defeat'; entity: string; count: number }
    | { type: 'reach-goal'; entity: string }
    | { type: 'survive'; seconds: number }
    | { type: 'score'; points: number }
    | { type: 'just-play' }
  )[];
  sceneSizes: { width: number; height: number }[];
  /** Entity ids that are collectibles. */
  collectibles: string[];
  /** Entities the player can shoot (defeatable by shot) when it has a blaster. */
  shootable: string[];
  seed: number;
  maxSeconds: number;
}

export interface CheatRun {
  status: string;
  loseReason: string | null;
  /** In a sneak peek: why it ended (`level-done` means the level was won). */
  peekEndReason: string | null;
  seconds: number;
  /** Scenes started (1 = still in the first). */
  scenesReached: number;
  score: number;
  seed: number;
  inputLog: InputLogEntry[];
}

export function runCheatWin(plan: CheatPlan): CheatRun {
  const spark = window.__spark;
  spark.setTimeScale(0);
  spark.restart(plan.seed);
  spark.sendInput({});
  spark.setCheat('invincible', true);
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);
  const maxSteps = Math.round(plan.maxSeconds * 60);
  let steps = 0;
  let scenesReached = 1;
  let state = spark.getState();
  // Stop on runaway spawning (reported by the play layer; playing on only slows QA down).
  while (state.status === 'playing' && steps < maxSteps && state.entities.length <= 3000) {
    const player = state.player;
    if (player && steps % 4 === 0) {
      const win = plan.wins[state.sceneIndex] ?? plan.wins[0]!;
      const size = plan.sceneSizes[state.sceneIndex] ?? plan.sceneSizes[0]!;
      const nearest = (ids: string[]) =>
        state.entities
          .filter((e) => ids.includes(e.entity))
          .sort((a, b) => dist(a, player) - dist(b, player))[0];
      let target: { x: number; y: number } | undefined;
      if (win.type === 'collect') target = nearest([win.entity]);
      else if (win.type === 'score' || win.type === 'just-play')
        target = nearest(plan.collectibles);
      else if (win.type === 'reach-goal') target = nearest([win.entity]);
      else if (win.type === 'defeat') {
        const enemy = nearest([win.entity]);
        if (enemy) {
          // Shooters line up below their target (most blasters aim up); stompers drop onto it.
          target = plan.shootable.includes(enemy.entity)
            ? { x: enemy.x, y: Math.min(size.height - player.height / 2, enemy.y + 220) }
            : { x: enemy.x, y: enemy.y - enemy.height / 2 - player.height };
        }
      }
      if (target) spark.teleport(target.x, target.y);
    }
    spark.step(1);
    steps++;
    state = spark.getState();
    scenesReached = Math.max(scenesReached, state.sceneIndex + 1);
  }
  return {
    status: state.status,
    loseReason: state.loseReason,
    peekEndReason: state.peekEndReason,
    seconds: steps / 60,
    scenesReached,
    score: state.score,
    seed: plan.seed,
    inputLog: spark.getInputLog(),
  };
}
