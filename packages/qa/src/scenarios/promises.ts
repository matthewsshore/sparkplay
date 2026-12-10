/**
 * The design's promises in their fixed form (`check` on a promise, `PromiseCheckSchema` in
 * `packages/spec/src/game-design.ts`), checked in plain code (Stage 2 of the reliability plan,
 * `docs/qa/stage-2-plan.md`). The Game Director writes them from the kid's words and the builder
 * can't change them; QA plays each one the same reliable way (`run-promise.ts` in the page),
 * so a check can't guess wrong about how our games work (game over and Play again, the start
 * grace, spawned copies, the endless world).
 *
 * The build loop writes a game's checkable promises to `<game>/promises.json`; promises
 * without a check are tested by QA's scenario writer from their sentence instead.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PromiseCheckSchema,
  tileCells,
  type GameManifest,
  type PromiseCheck,
} from '@sparkplay/spec';
import {
  AUTO_RUNNER_DEFAULTS,
  CHASE_DEFAULT_SPEED,
  FLYING_DEFAULTS,
  PATROL_DEFAULT_SPEED,
  PLATFORMER_DEFAULTS,
  TAP_TO_MOVE_DEFAULTS,
  TOP_DOWN_DEFAULTS,
} from '@sparkplay/sdk/headless';
import { z } from 'zod';
import { gameRoles } from '../game-roles.js';
import type { PromiseRunInput } from './run-promise.js';
import { spawnGaps } from './spawn-waits.js';

export const PROMISES_FILE = 'promises.json';

export interface CheckedPromise {
  /** The promise's sentence, as the Director wrote it. */
  text: string;
  check: PromiseCheck;
}

const FileSchema = z.array(z.strictObject({ text: z.string().min(1), check: PromiseCheckSchema }));

/** Writes a game's checkable promises (those with a check); removes the file when there are none. */
export function savePromises(
  gameDir: string,
  promises: readonly { text: string; check?: PromiseCheck | undefined }[],
): CheckedPromise[] {
  const file = join(gameDir, PROMISES_FILE);
  const checked = promises.flatMap((p) => (p.check ? [{ text: p.text, check: p.check }] : []));
  if (checked.length === 0) rmSync(file, { force: true });
  else writeFileSync(file, `${JSON.stringify(checked, null, 2)}\n`);
  return checked;
}

/** A game's checkable promises; an unreadable file is reported, not guessed at. */
export function loadPromises(gameDir: string): { promises: CheckedPromise[]; error?: string } {
  const file = join(gameDir, PROMISES_FILE);
  if (!existsSync(file)) return { promises: [] };
  try {
    const parsed = FileSchema.safeParse(JSON.parse(readFileSync(file, 'utf8')));
    return parsed.success
      ? { promises: parsed.data }
      : { promises: [], error: parsed.error.issues.map((i) => i.message).join('; ') };
  } catch (error) {
    return { promises: [], error: (error as Error).message };
  }
}

/** What a promise check found. */
export interface PromiseResult extends CheckedPromise {
  /** true: kept; false: seen broken; null: couldn't check. */
  pass: boolean | null;
  message: string;
  seed?: number;
  steps?: number;
  inputLog?: unknown[];
}

/** Things that cost a life in this game: its hazards (enemies that hurt carry `hazard` too). */
function hurtingThings(manifest: GameManifest, promises: readonly CheckedPromise[]): string[] {
  const named = promises.flatMap((p) =>
    p.check.type === 'touch' && p.check.effect === 'lose-life' ? [p.check.thing] : [],
  );
  return [...new Set([...named, ...gameRoles(manifest).hazards])].filter(
    (id) => manifest.entities[id] !== undefined,
  );
}

/** The things each level puts in play: placed, in its tiles or obstacles, or made by a spawner there. */
function levelThings(manifest: GameManifest): Set<string>[] {
  return manifest.scenes.map((scene) => {
    const placed = new Set<string>(scene.spawns.map((s) => s.entity));
    if (scene.tiles) for (const c of tileCells(scene.tiles)) placed.add(c.entity);
    for (const g of scene.generate ?? []) if (g.type === 'obstacles') placed.add(g.obstacle);
    placed.add(manifest.player);
    // What a spawner or wave in this level makes (and what those make).
    for (let grew = true; grew;) {
      grew = false;
      for (const id of [...placed])
        for (const b of manifest.entities[id]?.behaviors ?? [])
          if ((b.type === 'spawner' || b.type === 'waves') && !placed.has(b.entity)) {
            placed.add(b.entity);
            grew = true;
          }
    }
    return placed;
  });
}

/**
 * The first level any of `things` is in play (0 = the first). A thing no level places (a script
 * makes it) counts from the first level: QA can't tell when a script makes it.
 */
export function firstLevel(manifest: GameManifest, ...things: string[]): number {
  const level = levelThings(manifest).findIndex((here) => things.some((t) => here.has(t)));
  return Math.max(0, level);
}

/**
 * What the page needs to play a promise, or undefined for one checked without playing (`win`
 * is the rule check's, `levels-harder` and `outrun` read the manifest).
 */
export function promiseRunInput(
  promise: CheckedPromise,
  manifest: GameManifest,
  all: readonly CheckedPromise[] = [promise],
): PromiseRunInput | undefined {
  const check = promise.check;
  if (check.type === 'win' || check.type === 'levels-harder' || check.type === 'outrun')
    return undefined;
  const thing = 'thing' in check ? check.thing : undefined;
  const gap = thing ? (spawnGaps(manifest).get(thing) ?? 0) : 0;
  const range = thing
    ? manifest.entities[thing]?.behaviors.find((b) => b.type === 'chase')
    : undefined;
  const chaseRange = range && 'range' in range ? range.range : undefined;
  const movement = gameRoles(manifest).movement;
  const solid = thing
    ? (manifest.entities[thing]?.behaviors.some((b) => b.type === 'solid') ?? false)
    : false;
  const hurts = hurtingThings(manifest, all);
  return {
    text: promise.text,
    check,
    seed: 1,
    waitSeconds: Math.max(3, gap + 2),
    sideView: movement === 'platformer' || movement === 'auto-runner' || movement === 'flying',
    pointerSteer: movement === 'tap-to-move',
    solid,
    awayPx: Math.round(Math.min(300, chaseRange ? chaseRange * 0.7 : 300)),
    hurts,
    // Losing every life starts where the first thing that costs one is.
    level: firstLevel(
      manifest,
      ...(thing ? [thing] : check.type === 'lose-all-lives' ? hurts : []),
    ),
  };
}

/** How much a level asks of the kid, by the numbers a manifest states. */
export interface LevelSize {
  area: number;
  dangers: number;
  things: number;
  goal: number;
  platforms: number;
}

const LEVEL_WORDS: Record<keyof LevelSize, string> = {
  area: 'size',
  dangers: 'dangers',
  things: 'things to collect',
  goal: 'win target',
  platforms: 'platforms',
};

export function levelSizes(manifest: GameManifest): LevelSize[] {
  const roles = gameRoles(manifest);
  const dangers = new Set([...roles.hazards, ...roles.defeatable]);
  const collect = new Set(roles.collectibles);
  return manifest.scenes.map((scene) => {
    const placed: string[] = [];
    for (const s of scene.spawns)
      placed.push(...Array<string>(s.place === 'scatter' ? s.count : 1).fill(s.entity));
    if (scene.tiles) placed.push(...tileCells(scene.tiles).map((c) => c.entity));
    let platforms = 0;
    for (const g of scene.generate ?? []) {
      if (g.type === 'obstacles') placed.push(...Array<string>(g.count).fill(g.obstacle));
      else platforms += g.count;
    }
    const win = scene.win ?? manifest.rules.win;
    const goal =
      'count' in win && typeof win.count === 'number'
        ? win.count
        : 'seconds' in win && typeof win.seconds === 'number'
          ? win.seconds
          : 0;
    const width = scene.size?.width ?? manifest.display?.width ?? 720;
    const height = scene.size?.height ?? manifest.display?.height ?? 1280;
    return {
      area: width * height,
      dangers: placed.filter((e) => dangers.has(e)).length,
      things: placed.filter((e) => collect.has(e)).length,
      goal,
      platforms,
    };
  });
}

/** `levels-harder`: each level asks more than the one before in at least one way. */
export function levelsHarder(manifest: GameManifest): { pass: boolean | null; message: string } {
  const sizes = levelSizes(manifest);
  if (sizes.length < 2)
    return { pass: false, message: 'The game has only one level, so no level is harder.' };
  const describe = (s: LevelSize) =>
    (Object.keys(LEVEL_WORDS) as (keyof LevelSize)[])
      .map((k) => `${LEVEL_WORDS[k]} ${s[k]}`)
      .join(', ');
  for (let i = 1; i < sizes.length; i++) {
    const before = sizes[i - 1]!;
    const now = sizes[i]!;
    const more = (Object.keys(LEVEL_WORDS) as (keyof LevelSize)[]).some((k) => now[k] > before[k]);
    if (!more)
      return {
        pass: false,
        message: `Level ${i + 1} asks no more than level ${i} (${describe(now)} against ${describe(before)}).`,
      };
  }
  return { pass: true, message: 'Each level is bigger or has more to do or avoid than the last.' };
}

/** How fast each kind of hero moves when the manifest doesn't say (the SDK's defaults). */
const HERO_SPEEDS: Record<string, number> = {
  platformer: PLATFORMER_DEFAULTS.speed,
  'top-down': TOP_DOWN_DEFAULTS.speed,
  flying: FLYING_DEFAULTS.speed,
  'auto-runner': AUTO_RUNNER_DEFAULTS.speed,
  'tap-to-move': TAP_TO_MOVE_DEFAULTS.speed,
};

/**
 * `outrun`: the hero is faster than the thing, by the speeds the manifest states (or the SDK's
 * defaults). Read, not played: playing it means guessing a clear path on the map, which is what
 * the model-written "outrun the chaser" tests got wrong.
 */
export function outrun(
  manifest: GameManifest,
  thing: string,
): { pass: boolean | null; message: string } {
  const move = manifest.entities[manifest.player]?.behaviors.find((b) => b.type in HERO_SPEEDS);
  if (!move) return { pass: null, message: "The hero has no movement, so this couldn't be tried." };
  const heroSpeed = ('speed' in move ? move.speed : undefined) ?? HERO_SPEEDS[move.type]!;
  const it = manifest.entities[thing];
  if (!it) return { pass: null, message: `The game has no ${thing}, so this couldn't be tried.` };
  let speed = 0;
  let how = '';
  for (const b of it.behaviors) {
    if (b.type === 'chase') {
      speed = Math.max(speed, b.speed ?? CHASE_DEFAULT_SPEED);
      how = 'chases';
    } else if (b.type === 'patrol' && !how) {
      speed = b.speed ?? PATROL_DEFAULT_SPEED;
      how = 'patrols';
    }
  }
  // No chase or patrol: if it moves, the game's scripts move it, at a speed QA can't read.
  if (!how)
    return {
      pass: null,
      message: `A ${thing} doesn't chase or patrol, so how fast it goes is up to the game's scripts and couldn't be read.`,
    };
  return heroSpeed > speed
    ? {
        pass: true,
        message: `The hero moves at ${heroSpeed}; a ${thing} ${how} at ${speed}.`,
      }
    : {
        pass: false,
        message: `a ${thing} ${how} at ${speed}, as fast as or faster than the hero (${heroSpeed}), so the hero can't get away.`,
      };
}
