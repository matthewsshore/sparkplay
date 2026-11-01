/**
 * The game simulation: scenes, entities and hooks, stepped at a fixed rate.
 *
 * The world has no Phaser and no real clock in it. Given the same manifest, seed and inputs
 * it always ends in the same state, which is what makes QA failures replayable.
 */
import {
  DEFAULT_DISPLAY,
  type GameManifest,
  type Hook,
  type Scene,
  type Spawn,
} from '@sparkplay/spec';
import { STEP_SECONDS } from './loop.js';
import { Rng } from './rng.js';
import { secondsToSteps, Timers, type TimerApi } from './timers.js';

/** Size used for entities whose manifest entry has no `size`. */
export const DEFAULT_ENTITY_SIZE = { width: 64, height: 64 } as const;

/** One entity in the world. Positions are the entity's center, in world pixels. */
export interface EntityState {
  /** Unique within a run; never reused. */
  id: number;
  /** The manifest entity (template) this was made from. */
  entity: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Velocity in pixels per second. */
  vx: number;
  vy: number;
}

/** A snapshot of the whole world. Changing it doesn't change the game. */
export interface WorldState {
  seed: number;
  sceneIndex: number;
  sceneId: string;
  /** Steps since the game started. */
  step: number;
  /** Game seconds since the game started. */
  time: number;
  /** Game seconds since the current scene started. */
  sceneTime: number;
  /** Input actions held during the last step, sorted. */
  actions: string[];
  entities: EntityState[];
}

/** One change in held input actions. They stay held from `step` until the next entry. */
export interface InputLogEntry {
  step: number;
  /** Actions held from this step on, sorted. Empty = nothing held. */
  actions: string[];
}

/** Reads the input actions for the current step. */
export interface InputApi {
  /** True while `action` is held. */
  isDown(action: string): boolean;
  /** True only on the step `action` started being held. */
  wasPressed(action: string): boolean;
}

/**
 * What a script function (or timer callback) receives. Everything a script needs for time,
 * randomness and input comes from here, never from `Date.now`, `Math.random` or the DOM.
 */
export interface ScriptContext {
  readonly sceneId: string;
  /** Steps since the game started. */
  readonly step: number;
  /** Game seconds since the game started. */
  readonly time: number;
  /** Game seconds since the current scene started. */
  readonly sceneTime: number;
  /** Seeded random numbers. Use instead of `Math.random`. */
  readonly rng: Rng;
  /** Game-time timers, cleared when the scene changes. Use instead of `setTimeout`. */
  readonly timers: TimerApi<ScriptContext>;
  readonly input: InputApi;
  /** Creates a copy of a manifest entity centered at (`x`, `y`). Returns its id. */
  spawn(entity: string, x: number, y: number): number;
  /** Removes an entity. Returns false if it was already gone. */
  despawn(id: number): boolean;
  /** Sets an entity's velocity in pixels per second. Returns false if it doesn't exist. */
  setVelocity(id: number, vx: number, vy: number): boolean;
}

/** A custom script function, registered by name and called from the manifest's `hooks`. */
export type ScriptFn = (context: ScriptContext) => void;

export interface WorldOptions {
  seed: number;
  /** Script functions by name. Every script named in the manifest's hooks must be here. */
  scripts?: Readonly<Record<string, ScriptFn>>;
}

/** Hook events the runtime fires so far. The others fire once their blocks exist. */
type SceneHook = Extract<Hook, { on: 'start' | 'update' | 'every' }>;

export class World {
  readonly manifest: GameManifest;
  readonly seed: number;
  /** Seeded random numbers for everything in this run. */
  readonly rng: Rng;

  private readonly scripts: Readonly<Record<string, ScriptFn>>;
  private entities: EntityState[] = [];
  private nextId = 1;
  private stepCount = 0;
  private sceneStartStep = 0;
  private currentSceneIndex = 0;
  private readonly timers = new Timers<ScriptContext>();
  private held = new Set<string>();
  private previouslyHeld = new Set<string>();
  private pendingInput: string[] | undefined;
  private readonly log: InputLogEntry[] = [];
  private readonly context: ScriptContext = this.createContext();

  /** Validated manifest in, first scene loaded. Throws if a hook's script is missing. */
  constructor(manifest: GameManifest, options: WorldOptions) {
    this.manifest = manifest;
    this.seed = options.seed;
    this.rng = new Rng(options.seed);
    this.scripts = options.scripts ?? {};
    checkScripts(manifest, this.scripts);
    this.loadScene(0);
  }

  get scene(): Scene {
    return this.manifest.scenes[this.currentSceneIndex]!;
  }

  get sceneIndex(): number {
    return this.currentSceneIndex;
  }

  /** World size of the current scene (defaults to the display size). */
  get sceneSize(): { width: number; height: number } {
    return this.scene.size ?? displaySize(this.manifest);
  }

  /** Game seconds since the game started. */
  get time(): number {
    return this.stepCount * STEP_SECONDS;
  }

  /** Game seconds since the current scene started. */
  get sceneTime(): number {
    return (this.stepCount - this.sceneStartStep) * STEP_SECONDS;
  }

  /** The live entities. Read-only: use the world's methods to change them. */
  get liveEntities(): readonly Readonly<EntityState>[] {
    return this.entities;
  }

  /** Removes every entity and starts scene `index`: spawns its entities, then runs `start` hooks. */
  loadScene(index: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= this.manifest.scenes.length) {
      throw new Error(
        `Scene index must be 0 to ${this.manifest.scenes.length - 1}, got ${String(index)}.`,
      );
    }
    this.currentSceneIndex = index;
    this.sceneStartStep = this.stepCount;
    this.entities = [];
    this.timers.clear();
    for (const spawn of this.scene.spawns) this.applySpawn(spawn);
    this.runHooks('start');
  }

  /** Creates one copy of a manifest entity centered at (`x`, `y`). */
  spawn(entity: string, x: number, y: number): EntityState {
    const template = this.manifest.entities[entity];
    if (!template) throw new Error(`Unknown entity ${JSON.stringify(entity)}.`);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`spawn: x and y must be numbers, got (${String(x)}, ${String(y)}).`);
    }
    const size = template.size ?? DEFAULT_ENTITY_SIZE;
    const state: EntityState = {
      id: this.nextId++,
      entity,
      x,
      y,
      width: size.width,
      height: size.height,
      vx: 0,
      vy: 0,
    };
    this.entities.push(state);
    return state;
  }

  /** Removes an entity. Returns false if it was already gone. */
  despawn(id: number): boolean {
    const index = this.entities.findIndex((e) => e.id === id);
    if (index < 0) return false;
    this.entities.splice(index, 1);
    return true;
  }

  /**
   * Sets the input actions held from the next step on (e.g. `["left", "jump"]`). The input
   * layer calls this; changes are recorded in {@link inputLog} for replays.
   */
  setInput(actions: Iterable<string>): void {
    const list = [...new Set(actions)].sort();
    for (const action of list) {
      if (typeof action !== 'string' || action.length === 0 || action.length > 40) {
        throw new Error(
          `Input actions must be names of 1 to 40 characters, got ${JSON.stringify(action)}.`,
        );
      }
    }
    this.pendingInput = list;
  }

  /** Every change in held input so far. With the seed, this replays the run exactly. */
  get inputLog(): InputLogEntry[] {
    return this.log.map((e) => ({ step: e.step, actions: [...e.actions] }));
  }

  /**
   * Advances the game by one fixed step, in this order: apply input, move entities by their
   * velocity, run due timers, run `update` hooks, run `every` hooks.
   */
  step(): void {
    this.stepCount++;
    this.previouslyHeld = this.held;
    if (this.pendingInput !== undefined) {
      const next = this.pendingInput;
      this.pendingInput = undefined;
      if (!sameActions(next, this.held)) {
        this.held = new Set(next);
        this.log.push({ step: this.stepCount, actions: next });
      }
    }
    for (const e of this.entities) {
      e.x += e.vx * STEP_SECONDS;
      e.y += e.vy * STEP_SECONDS;
    }
    this.timers.run(this.stepCount, this.context);
    this.runHooks('update');
    this.runHooks('every');
  }

  /** A deep copy of the current state. */
  getState(): WorldState {
    return {
      seed: this.seed,
      sceneIndex: this.currentSceneIndex,
      sceneId: this.scene.id,
      step: this.stepCount,
      time: this.time,
      sceneTime: this.sceneTime,
      actions: [...this.held].sort(),
      entities: this.entities.map((e) => ({ ...e })),
    };
  }

  private applySpawn(spawn: Spawn): void {
    if (spawn.place === 'at') {
      this.spawn(spawn.entity, spawn.x, spawn.y);
      return;
    }
    const { width, height } = this.sceneSize;
    const area = spawn.area ?? { x: 0, y: 0, width, height };
    for (let i = 0; i < spawn.count; i++) {
      const x = this.rng.range(area.x, area.x + area.width);
      const y = this.rng.range(area.y, area.y + area.height);
      this.spawn(spawn.entity, x, y);
    }
  }

  private runHooks(on: SceneHook['on']): void {
    const sceneSteps = this.stepCount - this.sceneStartStep;
    for (const hook of this.manifest.hooks) {
      if (hook.on !== on) continue;
      if (hook.scene !== undefined && hook.scene !== this.scene.id) continue;
      if (hook.on === 'every') {
        const interval = secondsToSteps(hook.seconds);
        if (sceneSteps === 0 || sceneSteps % interval !== 0) continue;
      }
      this.scripts[hook.script]!(this.context);
    }
  }

  /** One context object per world; its getters always read the live state. */
  private createContext(): ScriptContext {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- getters need the world.
    const world = this;
    return {
      get sceneId() {
        return world.scene.id;
      },
      get step() {
        return world.stepCount;
      },
      get time() {
        return world.time;
      },
      get sceneTime() {
        return world.sceneTime;
      },
      get rng() {
        return world.rng;
      },
      timers: {
        after: (seconds, callback) => world.timers.after(seconds, callback),
        every: (seconds, callback) => world.timers.every(seconds, callback),
        cancel: (id) => world.timers.cancel(id),
      },
      input: {
        isDown: (action) => world.held.has(action),
        wasPressed: (action) => world.held.has(action) && !world.previouslyHeld.has(action),
      },
      spawn: (entity, x, y) => world.spawn(entity, x, y).id,
      despawn: (id) => world.despawn(id),
      setVelocity: (id, vx, vy) => {
        const entity = world.entities.find((e) => e.id === id);
        if (!Number.isFinite(vx) || !Number.isFinite(vy)) {
          throw new Error(
            `setVelocity: vx and vy must be numbers, got (${String(vx)}, ${String(vy)}).`,
          );
        }
        if (!entity) return false;
        entity.vx = vx;
        entity.vy = vy;
        return true;
      },
    };
  }
}

function displaySize(manifest: GameManifest): { width: number; height: number } {
  return {
    width: manifest.display?.width ?? DEFAULT_DISPLAY.width,
    height: manifest.display?.height ?? DEFAULT_DISPLAY.height,
  };
}

/** Throws a readable error if a hook names a script function that wasn't provided. */
function checkScripts(manifest: GameManifest, scripts: Readonly<Record<string, ScriptFn>>): void {
  const missing = [...new Set(manifest.hooks.map((h) => h.script))].filter(
    (name) => !Object.hasOwn(scripts, name) || typeof scripts[name] !== 'function',
  );
  if (missing.length > 0) {
    const list = missing.map((m) => JSON.stringify(m)).join(', ');
    throw new Error(
      `The manifest's hooks use script functions that weren't provided: ${list}. ` +
        `Pass them to createGame, e.g. createGame({ ..., scripts: { ${missing[0]!} } }).`,
    );
  }
}

function sameActions(list: readonly string[], set: ReadonlySet<string>): boolean {
  return list.length === set.size && list.every((a) => set.has(a));
}

/**
 * Re-runs a game from its seed and input log for `steps` steps. Given the same manifest,
 * scripts, seed and log, the result is always the same as the original run.
 */
export function replay(
  manifest: GameManifest,
  options: WorldOptions,
  log: readonly InputLogEntry[],
  steps: number,
): World {
  const world = new World(manifest, options);
  const byStep = new Map(log.map((e) => [e.step, e.actions]));
  for (let step = 1; step <= steps; step++) {
    const actions = byStep.get(step);
    if (actions) world.setInput(actions);
    world.step();
  }
  return world;
}
