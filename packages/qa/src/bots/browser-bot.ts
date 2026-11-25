/// <reference path="../spark-window.d.ts" />
/**
 * Generic play bots that run inside the game page through `window.__spark`. Everything the bot
 * needs is inside `runBot` (Playwright sends the function's source to the page), so it must
 * not use imports or outside helpers.
 */
import type { InputLogEntry } from '@sparkplay/sdk/headless';

export type BotStyle =
  'flying' | 'platformer' | 'auto-runner' | 'top-down' | 'tap-to-move' | 'idle';

export interface BotOptions {
  style: BotStyle;
  seed: number;
  /** Game seconds to play. */
  seconds: number;
  invincible: boolean;
  /** Entity names by role, from the manifest. */
  roles: { collectibles: string[]; hazards: string[]; defeatable: string[]; solids: string[] };
  /**
   * Keep a picture of the game every `every` steps while it plays (at most `max`, `width` pixels
   * wide), for the journey's clips (`pnpm clips`). Off for QA.
   */
  capture?: { every: number; max: number; width: number };
}

export interface BotRun {
  style: BotStyle;
  seed: number;
  status: string;
  loseReason: string | null;
  /** Why a sneak peek ended (`level-done` means its goal was reached: a win). */
  peekEndReason?: string | null;
  seconds: number;
  score: number;
  collected: number;
  defeated: number;
  scenesReached: number;
  /** How far the player travelled in total (pixels). */
  travelled: number;
  maxEntities: number;
  /** A player position was NaN/Infinity or far outside the scene. */
  badPosition: string | null;
  inputLog: InputLogEntry[];
  /** The pictures kept with `capture` (JPEG data URLs). */
  frames?: string[];
}

/** Plays one game in the page. Runs in the browser. */
export async function runBot(o: BotOptions): Promise<BotRun> {
  const spark = window.__spark;
  spark.setTimeScale(0);
  spark.restart(o.seed);
  if (o.invincible) spark.setCheat('invincible', true);
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);
  let travelled = 0;
  let maxEntities = 0;
  let scenesReached = 1;
  let badPosition: string | null = null;
  let last: { x: number; y: number } | null = null;
  let stuckSteps = 0;
  let flapped = false;
  const frames: string[] = [];
  const steps = Math.round(o.seconds * 60);
  let state = spark.getState();
  for (let i = 0; i < steps && state.status === 'playing'; i += 2) {
    const p = state.player;
    maxEntities = Math.max(maxEntities, state.entities.length);
    // Far past the runaway limit: the play layer reports it; playing on only slows QA down.
    if (maxEntities > 3000) break;
    scenesReached = Math.max(scenesReached, state.sceneIndex + 1);
    if (!p) {
      spark.sendInput({});
      state = spark.step(2);
      continue;
    }
    // Runs in the page, so the limit is written out: ENDLESS_SIZE * 1.25, as in
    // `impossiblePosition` (position.test.ts checks they match).
    const limit = 500_000;
    if (
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.y) ||
      Math.abs(p.x) > limit ||
      Math.abs(p.y) > limit
    ) {
      badPosition = `(${String(p.x)}, ${String(p.y)}) at step ${state.step}`;
      break;
    }
    if (last) {
      const moved = dist(last, p);
      travelled += moved;
      stuckSteps = moved < 0.5 ? stuckSteps + 2 : 0;
    }
    last = { x: p.x, y: p.y };

    // Pick a target from the roles: things to collect or defeat (the closest one).
    const wanted = state.entities.filter(
      (e) => o.roles.collectibles.includes(e.entity) || o.roles.defeatable.includes(e.entity),
    );
    const target = wanted.sort((a, b) => dist(a, p) - dist(b, p))[0];
    const danger = state.entities
      .filter((e) => o.roles.hazards.includes(e.entity) && dist(e, p) < 160)
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    const actions: string[] = [];
    let pointer: { x: number; y: number } | null = null;
    const toScreen = (pt: { x: number; y: number }) => ({
      x: pt.x - state.camera.x,
      y: pt.y - state.camera.y,
    });

    switch (o.style) {
      case 'flying': {
        if (target) {
          if (target.x > p.x + 15) actions.push('right');
          if (target.x < p.x - 15) actions.push('left');
        }
        const wantY = danger && danger.y > p.y ? p.y - 120 : (target?.y ?? p.y - 100);
        const flap: boolean = !flapped && p.y > wantY + 10 && p.vy > -60;
        if (flap) actions.push('primary');
        flapped = flap;
        break;
      }
      case 'platformer':
      case 'auto-runner': {
        if (o.style === 'platformer' && target) {
          if (target.x > p.x + 15) actions.push('right');
          if (target.x < p.x - 15) actions.push('left');
        }
        const ahead = state.entities.some(
          (e) =>
            (o.roles.hazards.includes(e.entity) || o.roles.solids.includes(e.entity)) &&
            e.x > p.x &&
            e.x - p.x < 170 &&
            Math.abs(e.y - p.y) < 120,
        );
        const above = target !== undefined && target.y < p.y - 40 && Math.abs(target.x - p.x) < 200;
        if (state.grounded && (ahead || above || stuckSteps > 20)) actions.push('up');
        break;
      }
      case 'top-down':
      case 'tap-to-move': {
        let goal = target ? { x: target.x, y: target.y } : null;
        if (danger) {
          // Step sideways away from the hazard.
          const dx = p.x - danger.x;
          const dy = p.y - danger.y;
          goal = { x: p.x + dx - dy * 0.5, y: p.y + dy + dx * 0.5 };
        }
        if (goal) {
          actions.push('primary');
          pointer = toScreen(goal);
        }
        break;
      }
      case 'idle':
        break;
    }
    spark.sendInput({ actions, pointer });
    state = spark.step(2);
    if (o.capture && i % o.capture.every === 0 && frames.length < o.capture.max) {
      // Let the view draw the new state, then keep a smaller copy of the canvas.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const canvas = document.querySelector('canvas');
      if (canvas) {
        const copy = document.createElement('canvas');
        copy.width = o.capture.width;
        copy.height = Math.round((canvas.height / canvas.width) * o.capture.width);
        copy.getContext('2d')?.drawImage(canvas, 0, 0, copy.width, copy.height);
        frames.push(copy.toDataURL('image/jpeg', 0.85));
      }
    }
  }
  spark.sendInput({});
  const final = spark.getState();
  return {
    style: o.style,
    seed: o.seed,
    status: final.status,
    loseReason: final.loseReason,
    peekEndReason: final.peekEndReason ?? null,
    seconds: final.time,
    score: final.score,
    collected: Object.values(final.collected).reduce((a, b) => a + b, 0),
    defeated: Object.values(final.defeated).reduce((a, b) => a + b, 0),
    scenesReached: Math.max(scenesReached, final.sceneIndex + 1),
    travelled: Math.round(travelled),
    maxEntities,
    badPosition,
    inputLog: spark.getInputLog(),
    ...(o.capture && { frames }),
  };
}
