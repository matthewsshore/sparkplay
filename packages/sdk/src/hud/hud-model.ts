/**
 * What the HUD shows, worked out from the game state. Pure, so it is unit-tested; the Phaser
 * HUD just draws this. Text is short and friendly; icons carry the meaning for pre-readers.
 */
import type { GameManifest } from '@sparkplay/spec';
import type { WorldState } from '../runtime/world.js';

export interface HudModel {
  score: number;
  /** Hearts: `left` full, `max - left` empty. Null if the game has no lives. */
  lives: { left: number; max: number } | null;
  /** Progress toward this scene's goal, shown with the target's icon. */
  goal:
    | { kind: 'collect' | 'defeat'; entity: string; done: number; target: number }
    | { kind: 'score'; done: number; target: number }
    | null;
  /** Whole seconds left: of the time limit, or until a `survive` goal is reached. */
  timer: { seconds: number; kind: 'time-limit' | 'survive' } | null;
  /** Shown when the game has more than one scene (1-based). */
  level: { number: number; count: number } | null;
  /** Active power-ups with whole seconds left. */
  powerUps: { effect: string; seconds: number }[];
  /** A message from a scene intro or a script's `say`, or null. */
  message: string | null;
  /** Sneak peek: seconds left (null while a sooner countdown shows), or null in a full game. */
  peek: { seconds: number | null } | null;
  /** The end screen, once the game is won or lost (or the sneak peek is over). */
  end: { won: boolean; title: string; subtitle: string; score: number } | null;
}

const LOSE_SUBTITLES: Readonly<Record<string, string>> = {
  'out-of-lives': 'Out of lives',
  'time-up': "Time's up!",
  hazard: 'Ouch!',
};

export function hudModel(state: WorldState, manifest: GameManifest): HudModel {
  const scene = manifest.scenes[state.sceneIndex]!;
  const win = scene.win ?? manifest.rules.win;

  let goal: HudModel['goal'] = null;
  if (win.type === 'collect') {
    goal = {
      kind: 'collect',
      entity: win.entity,
      done: state.collected[win.entity] ?? 0,
      target: win.count,
    };
  } else if (win.type === 'defeat') {
    goal = {
      kind: 'defeat',
      entity: win.entity,
      done: state.defeated[win.entity] ?? 0,
      target: win.count,
    };
  } else if (win.type === 'score') {
    goal = { kind: 'score', done: Math.min(state.score, win.points), target: win.points };
  }

  const remaining = (total: number) => Math.max(0, Math.ceil(total - state.sceneTime - 1e-9));
  let timer: HudModel['timer'] = null;
  if (manifest.rules.timeLimit !== undefined) {
    timer = { seconds: remaining(manifest.rules.timeLimit), kind: 'time-limit' };
  } else if (win.type === 'survive') {
    timer = { seconds: remaining(win.seconds), kind: 'survive' };
  }

  // A sneak peek with its own countdown would show two clocks: show only the one that ends first.
  let peek: HudModel['peek'] =
    state.peekSecondsLeft === null ? null : { seconds: state.peekSecondsLeft };
  if (peek?.seconds != null && timer) {
    if (timer.seconds <= peek.seconds) peek = { seconds: null };
    else timer = null;
  }

  let end: HudModel['end'] = null;
  if (state.status === 'peek-over') {
    const title = state.peekEndReason === 'level-done' ? 'You did it!' : "Time's up!";
    end = { won: true, title, subtitle: "That's the sneak peek!", score: state.score };
  }
  if (state.status === 'won') {
    end = { won: true, title: 'You did it!', subtitle: 'Great job!', score: state.score };
  } else if (state.status === 'lost') {
    const reason = state.loseReason ? LOSE_SUBTITLES[state.loseReason] : undefined;
    end = { won: false, title: 'Oh no!', subtitle: reason ?? 'Try again!', score: state.score };
  }

  return {
    score: state.score,
    lives:
      state.lives === null || manifest.rules.lives === undefined
        ? null
        : { left: Math.max(0, state.lives), max: manifest.rules.lives },
    goal,
    timer,
    level:
      manifest.scenes.length > 1
        ? { number: state.sceneIndex + 1, count: manifest.scenes.length }
        : null,
    powerUps: Object.entries(state.powerUps).map(([effect, seconds]) => ({
      effect,
      seconds: seconds ?? 0,
    })),
    message: state.message,
    peek,
    end,
  };
}
