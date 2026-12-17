/**
 * The game simulation: scenes, entities and hooks, stepped at a fixed rate.
 *
 * The world has no Phaser and no real clock in it. Given the same manifest, seed and inputs
 * it always ends in the same state, which is what makes QA failures replayable.
 */
import {
  DEFAULT_DISPLAY,
  MOVEMENT_BEHAVIORS,
  tileCells,
  type Behavior,
  type GameManifest,
  type Hook,
  type Scene,
  type Spawn,
  type WinRule,
} from '@sparkplay/spec';
import { overlaps, type Body } from './collision.js';
import { STEP_SECONDS } from './loop.js';
import {
  afterMove,
  autoRunnerVelocity,
  flyingVelocity,
  newMoverState,
  platformerVelocity,
  tapToMoveVelocity,
  topDownVelocity,
  type MoveInput,
  type MoverState,
} from './movement.js';
import { moveAndCollide, type SolidBox } from './physics.js';
import { GroundWalker, type StandingBox } from './ground.js';
import { boxIn, standingHeight } from './drawn-size.js';
import { insideScenery } from './scatter.js';
import { groundHeight, landArea } from './ground-shape.js';
import { patrolVelocity, type PatrolState } from './patrol.js';
import { followMove, followSpot, headingOf, startHeading, type FollowView } from './follow.js';
import { generate } from './generate.js';
import {
  aimVelocity,
  chaseVelocity,
  newWavesState,
  WAVES_MAX_ALIVE,
  wavesStep,
  type WavesState,
} from './enemies.js';
import {
  boostMovement,
  MAGNET_RANGE,
  MAGNET_SPEED,
  MAX_LIVES,
  POWER_UP_DEFAULT_SECONDS,
  type TimedEffect,
} from './powerups.js';
import {
  HIT_INVULNERABLE_SECONDS,
  KNOCKBACK_BOUNCE,
  KNOCKBACK_CLEARANCE,
  KNOCKBACK_SECONDS,
  CHASER_KNOCKBACK,
  isWinMet,
  loseReason,
  type GameStatus,
  type LoseReason,
  type PeekEndReason,
  type SceneProgress,
} from './rules.js';
import { Rng } from './rng.js';
import { secondsToSteps, Timers, type TimerApi } from './timers.js';

const MOVEMENT_TYPES: ReadonlySet<string> = new Set(MOVEMENT_BEHAVIORS);

/** What the renderer plays after a step: sounds, sparkle bursts and a music change. */
export interface WorldEvents {
  sounds: string[];
  bursts: { x: number; y: number; color: string }[];
  /** The music slot to loop from now on (set when a scene starts). */
  music?: string;
}

/** How long a message stays on screen, in game seconds. */
export const MESSAGE_SECONDS = 2.5;

/** Upward speed after stomping an enemy, in pixels per second. */
export const STOMP_BOUNCE = 450;
export const BLASTER_DEFAULT_EVERY = 0.4;
export const BLASTER_DEFAULT_SPEED = 600;

/** How far the camera moves toward its target each step (0..1). */
export const CAMERA_EASE = 0.2;

/**
 * Side-on games (platformer, auto-runner) on a phone have the on-screen buttons along the
 * bottom. The camera may look this far (screen pixels) below the scene's bottom edge, so the
 * ground sits above the buttons instead of behind them; renderers fill that strip with ground.
 */
export const GROUND_BAND = 220;

/** Most copies a spawner keeps alive when its `max` isn't set. */
export const SPAWNER_DEFAULT_MAX = 10;
/** Entities this far (pixels) outside the scene are removed. */
export const STRAY_MARGIN = 200;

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
  /**
   * The player's height above the floor on a shaped ground (`scene.ground`, 3D walk-around
   * games), world pixels. Unset elsewhere.
   */
  z?: number;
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
  /** Where the finger or mouse was during the last step (screen pixels), or null. */
  pointer: Point | null;
  /** Top-left corner of the camera view in world pixels (0, 0 when the scene fits the screen). */
  camera: Point;
  /** Test cheats in effect (always off in normal play). */
  cheats: Cheats;
  /** `playing` until the game is won or lost; then the world stops changing. */
  status: GameStatus;
  /** Why the game was lost, or null. */
  loseReason: LoseReason | null;
  /** Sneak peek only: seconds left of the peek, or null in a full game. */
  peekSecondsLeft: number | null;
  /** Why the sneak peek ended (status `peek-over`), or null. */
  peekEndReason: PeekEndReason | null;
  /** Total score (lasts the whole game). */
  score: number;
  /** Lives left, or null if the game has no lives. */
  lives: number | null;
  /** True while the player can't be hurt (just after losing a life). */
  invulnerable: boolean;
  /** True while the player stands on the ground or a solid (platformer, flying). */
  grounded: boolean;
  /** Power-up effects in play, with whole seconds left, e.g. `{ speed: 4 }`. */
  powerUps: Partial<Record<TimedEffect, number>>;
  /** The message on screen (from a scene intro or `say`), or null. */
  message: string | null;
  /** How many times each sfx slot has played this game (for QA). */
  sounds: Record<string, number>;
  /** The scripts' own memory (`context.state`). */
  scriptState: Record<string, number | string | boolean>;
  /** Copies collected in this scene, by entity name. */
  collected: Record<string, number>;
  /** Copies defeated in this scene, by entity name. */
  defeated: Record<string, number>;
  entities: EntityState[];
}

/** Test-only cheats, switched on through the test API. Blocks read them. */
export interface Cheats {
  /** Hazards and enemies can't hurt the player. */
  invincible: boolean;
}

export const CHEAT_NAMES = ['invincible'] as const satisfies readonly (keyof Cheats)[];

export interface Point {
  x: number;
  y: number;
}

/**
 * One change in input, applied at the start of `step`. The actions and pointer stay as given
 * until the next entry. Test API cheats and teleports are recorded here too, so test runs
 * replay exactly.
 */
export interface InputLogEntry {
  step: number;
  /** Actions held from this step on, sorted. Empty = nothing held. */
  actions: string[];
  /** Pointer position (screen pixels) from this step on. Omitted = no pointer. */
  pointer?: Point;
  /** Cheats changed at this step. */
  cheats?: Partial<Cheats>;
  /** The player was teleported to this world position at this step. */
  teleport?: Point;
}

/** Reads the input for the current step. */
export interface InputApi {
  /** True while `action` is held. */
  isDown(action: string): boolean;
  /** True only on the step `action` started being held. */
  wasPressed(action: string): boolean;
  /**
   * Where the finger or mouse is, in screen pixels (0 to the display size), or null when
   * nothing is touching. Converted to world pixels using the camera, so it lines up with
   * entity positions even in scrolling scenes.
   */
  readonly pointer: Readonly<Point> | null;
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
  /**
   * The current scene's whole size. The builder can make a scene much bigger than the one in
   * the manifest you wrote (3D walk-around levels become an endless world), so read sizes here
   * and never write them into scripts as numbers.
   */
  readonly scene: { readonly width: number; readonly height: number };
  /**
   * Where the level's own layout is: the whole scene, or on shaped ground the land in its middle
   * (`ground.area`), where the builder puts the things you placed. Use it for the level's
   * edges and for random spots, never numbers written into the script.
   */
  readonly area: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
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
  /** Shows a short message (1 to 80 characters) for `seconds` (default 2.5). */
  say(text: string, seconds?: number): void;
  /** Plays an `sfx` slot. */
  playSound(slot: string): void;
  /** A little burst of sparkles at (`x`, `y`), in `#rrggbb` (default gold). */
  burst(x: number, y: number, color?: string): void;
  /**
   * What the current hook is about: `entity` (the one collected or defeated) for `collect`
   * and `defeat`, `a` and `b` for `collide`; null for other hooks and timers.
   */
  readonly event: HookEvent | null;
  /** Copies of the live entities, optionally only those made from manifest entity `name`. */
  entities(name?: string): Readonly<EntityState>[];
  /** A copy of one entity, or null if it is gone. */
  entity(id: number): Readonly<EntityState> | null;
  /** Moves an entity. Returns false if it doesn't exist. */
  setPosition(id: number, x: number, y: number): boolean;
  /** Adds (or with a negative number, takes away) points. The score never goes below 0. */
  addScore(points: number): void;
  /** Adds (or takes away) lives, up to 10. Taking the last one loses the game. */
  addLives(lives: number): void;
  /** Wins the game now (for rules the blocks don't cover). */
  win(): void;
  /** Loses the game now. */
  lose(): void;
  /**
   * The scripts' own memory for this run: numbers, strings and true/false only. It starts
   * empty every play and every replay, so keep state here, never in module variables.
   */
  readonly state: Record<string, number | string | boolean>;
  /** Total score so far. */
  readonly score: number;
  /** Lives left, or null if the game has no lives. */
  readonly lives: number | null;
  /** `playing`, `won` or `lost`. */
  readonly status: GameStatus;
  /** A copy of the player's entity (position, size, velocity), or null if not in the scene. */
  readonly player: Readonly<EntityState> | null;
}

/** What a hook is about (see `ScriptContext.event`). */
export interface HookEvent {
  entity?: Readonly<EntityState>;
  a?: Readonly<EntityState>;
  b?: Readonly<EntityState>;
}

/** A custom script function, registered by name and called from the manifest's `hooks`. */
export type ScriptFn = (context: ScriptContext) => void;

export interface WorldOptions {
  seed: number;
  /** Script functions by name. Every script named in the manifest's hooks must be here. */
  scripts?: Readonly<Record<string, ScriptFn>>;
  /** Sneak-peek mode: first level only, and the game ends after `seconds`. */
  sneakPeek?: { seconds: number };
  /**
   * Called when a script function or timer callback throws; the game then carries on (that
   * call is skipped). Without it, errors are thrown to the caller.
   */
  onScriptError?: (error: unknown, script: string) => void;
}

/** Sneak-peek time cap limits and default, in seconds. */
export const SNEAK_PEEK_SECONDS = { min: 30, max: 120, default: 75 } as const;

type SceneHook = Extract<Hook, { on: 'start' | 'update' | 'every' }>;
type EventHook = Extract<Hook, { on: 'life-lost' | 'win' | 'lose' }>;

export class World {
  readonly manifest: GameManifest;
  readonly seed: number;
  /** Seeded random numbers for everything in this run. */
  readonly rng: Rng;

  private readonly scripts: Readonly<Record<string, ScriptFn>>;
  private readonly onScriptError: WorldOptions['onScriptError'];
  private entities: EntityState[] = [];
  private nextId = 1;
  private stepCount = 0;
  private sceneStartStep = 0;
  private currentSceneIndex = 0;
  private readonly timers = new Timers<ScriptContext>();
  private held = new Set<string>();
  private previouslyHeld = new Set<string>();
  private pointer: Point | null = null;
  private pendingInput: { actions: string[]; pointer: Point | null } | undefined;
  private readonly log: InputLogEntry[] = [];
  private cheatState: Cheats = { invincible: false };
  private pendingCheats: Partial<Cheats> = {};
  private pendingTeleport: Point | undefined;
  private gameStatus: GameStatus = 'playing';
  private readonly peekSteps: number | null;
  private peekReason: PeekEndReason | null = null;
  private lostBecause: LoseReason | null = null;
  private currentScore = 0;
  private livesLeft: number | null;
  private invulnerableUntilStep = 0;
  /** The push away from whatever last hurt the player, while it lasts. */
  private knock: { untilStep: number; vx: number; vy: number } | undefined;
  /** Chasers that just hurt the player: pushed back the other way, then holding back a moment. */
  private chaserRests = new Map<
    number,
    { untilStep: number; pushUntilStep: number; vx: number; vy: number }
  >();
  /** The way each leader of a follower (by entity id) last faced. */
  private headings = new Map<number, Point>();
  /** Side-on: the bottom of the player's feet when it last stood on the ground (followers walk there). */
  private followFloor: number | undefined;
  /** The hero's walker on a shaped ground (made on the scene's first step). */
  private walker: GroundWalker | undefined;
  private collected: Record<string, number> = {};
  private defeated: Record<string, number> = {};
  private goalReached = false;
  private mover: MoverState = newMoverState();
  /** Camera view's top-left corner, in world pixels. */
  private cam: Point = { x: 0, y: 0 };
  /** Patrol memory per entity id. */
  private patrols = new Map<number, PatrolState>();
  /** Shooter memory per entity id: the step it next fires. */
  private shooters = new Map<number, number>();
  /** Waves memory per entity id: progress through the waves, and the copies it sent. */
  private waves = new Map<number, { state: WavesState; made: number[] }>();
  /** Entities fired by `shoot` (they vanish when they hit the player). */
  private projectiles = new Set<number>();
  /** Shots fired by the player's blaster. */
  private playerShots = new Set<number>();
  /** The step the player's blaster fires next. */
  private blasterNext = 0;
  /** Messages waiting to be shown, and the current one. */
  private messages: { text: string; steps: number }[] = [];
  private messageNow: { text: string; untilStep: number } | null = null;
  /** Sounds and bursts from this step, for the renderer (output only, not game state). */
  private pendingEvents: WorldEvents = { sounds: [], bursts: [] };
  private soundCounts: Record<string, number> = {};
  private currentEvent: HookEvent | null = null;
  private readonly scriptState: Record<string, number | string | boolean> = {};
  /** Timed power-up effects: the step each one ends. */
  private effects = new Map<TimedEffect, number>();
  /** Spawner memory per entity id: when it next spawns, and the copies it made. */
  private spawners = new Map<number, { nextStep: number; made: number[] }>();
  /** Pairs touching during the last step, per collide hook, to fire only on first contact. */
  private contacts = new Set<string>();
  private readonly context: ScriptContext = this.createContext();

  /** Validated manifest in, first scene loaded. Throws if a hook's script is missing. */
  constructor(manifest: GameManifest, options: WorldOptions) {
    this.manifest = manifest;
    this.seed = options.seed;
    this.rng = new Rng(options.seed);
    this.scripts = options.scripts ?? {};
    this.onScriptError = options.onScriptError;
    this.livesLeft = manifest.rules.lives ?? null;
    if (options.sneakPeek) {
      const { seconds } = options.sneakPeek;
      if (
        !Number.isFinite(seconds) ||
        seconds < SNEAK_PEEK_SECONDS.min ||
        seconds > SNEAK_PEEK_SECONDS.max
      ) {
        throw new Error(
          `sneakPeek.seconds must be from ${SNEAK_PEEK_SECONDS.min} to ${SNEAK_PEEK_SECONDS.max}, got ${String(seconds)}.`,
        );
      }
      this.peekSteps = secondsToSteps(seconds);
    } else {
      this.peekSteps = null;
    }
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

  /**
   * Where scattered scenery keeps clear of (the hero's start on a walk-around ground: the view
   * and the physics place the same pieces from it).
   */
  get sceneryClear(): { x: number; y: number } | undefined {
    const at = this.walker?.start ?? this.player;
    return at ? { x: at.x, y: at.y } : undefined;
  }

  /** Removes every entity and starts scene `index`: spawns its entities, then runs `start` hooks. */
  /** Frees memory the world holds outside JavaScript (a shaped ground's physics). */
  dispose(): void {
    this.walker?.dispose();
    this.walker = undefined;
  }

  loadScene(index: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= this.manifest.scenes.length) {
      throw new Error(
        `Scene index must be 0 to ${this.manifest.scenes.length - 1}, got ${String(index)}.`,
      );
    }
    this.currentSceneIndex = index;
    this.sceneStartStep = this.stepCount;
    this.walker?.dispose();
    this.walker = undefined;
    this.entities = [];
    this.patrols = new Map();
    this.shooters = new Map();
    this.waves = new Map();
    this.projectiles = new Set();
    this.playerShots = new Set();
    this.blasterNext = this.stepCount + 1;
    this.spawners = new Map();
    this.timers.clear();
    this.collected = {};
    this.defeated = {};
    this.goalReached = false;
    this.contacts = new Set();
    this.invulnerableUntilStep = 0;
    this.knock = undefined;
    this.chaserRests = new Map();
    this.headings = new Map();
    this.followFloor = undefined;
    this.mover = newMoverState();
    for (const spawn of this.scene.spawns) this.applySpawn(spawn);
    if (this.scene.tiles) {
      for (const cell of tileCells(this.scene.tiles)) this.spawn(cell.entity, cell.x, cell.y);
    }
    if (this.scene.generate) {
      const player = this.entities.find((e) => e.entity === this.manifest.player);
      const start = player ?? { x: this.sceneSize.width / 2, y: this.sceneSize.height };
      for (const gen of this.scene.generate) {
        for (const p of generate(gen, this.manifest, this.sceneSize, start, this.rng)) {
          this.spawn(p.entity, p.x, p.y);
        }
      }
    }
    this.cam = { x: 0, y: 0 };
    this.updateCamera(true);
    this.messages = (this.scene.intro ?? []).map((text) => ({
      text,
      steps: secondsToSteps(MESSAGE_SECONDS),
    }));
    this.messageNow = null;
    this.advanceMessages();
    if (this.scene.music !== undefined) this.pendingEvents.music = this.scene.music;
    this.runHooks('start');
  }

  /** Creates one copy of a manifest entity centered at (`x`, `y`). */
  spawn(entity: string, x: number, y: number): EntityState {
    const template = this.manifest.entities[entity];
    if (!template) throw new Error(`Unknown entity ${JSON.stringify(entity)}.`);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`spawn: x and y must be numbers, got (${String(x)}, ${String(y)}).`);
    }
    // In 3D games characters are bigger, drawn and colliding at that size (drawn-size.ts).
    const box = boxIn(this.manifest, entity, { x, y }, template.size ?? DEFAULT_ENTITY_SIZE);
    const state: EntityState = {
      id: this.nextId++,
      entity,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      vx: 0,
      vy: 0,
    };
    this.entities.push(state);
    for (const behavior of template.behaviors) {
      if (behavior.type === 'patrol') {
        this.patrols.set(state.id, { origin: behavior.axis === 'y' ? state.y : state.x, dir: 1 });
      } else if (behavior.type === 'shoot') {
        this.shooters.set(state.id, this.stepCount + secondsToSteps(behavior.every));
      } else if (behavior.type === 'waves') {
        this.waves.set(state.id, { state: newWavesState(behavior, this.stepCount), made: [] });
      } else if (behavior.type === 'spawner') {
        this.spawners.set(state.id, {
          nextStep: this.stepCount + secondsToSteps(behavior.every),
          made: [],
        });
      }
    }
    return state;
  }

  /** Removes an entity. Returns false if it was already gone. */
  despawn(id: number): boolean {
    const index = this.entities.findIndex((e) => e.id === id);
    if (index < 0) return false;
    this.entities.splice(index, 1);
    this.patrols.delete(id);
    this.shooters.delete(id);
    this.waves.delete(id);
    this.projectiles.delete(id);
    this.playerShots.delete(id);
    this.spawners.delete(id);
    this.headings.delete(id);
    return true;
  }

  /**
   * Sets the input from the next step on: the actions held (e.g. `["left", "primary"]`) and
   * the pointer position in screen pixels (null = nothing touching). The input layer calls
   * this once per step; changes are recorded in {@link inputLog} for replays.
   */
  setInput(actions: Iterable<string>, pointer: Readonly<Point> | null = null): void {
    if (pointer !== null && (!Number.isFinite(pointer.x) || !Number.isFinite(pointer.y))) {
      throw new Error(
        `Input pointer must have number x and y, got (${String(pointer.x)}, ${String(pointer.y)}).`,
      );
    }
    const list = [...new Set(actions)].sort();
    for (const action of list) {
      if (typeof action !== 'string' || action.length === 0 || action.length > 40) {
        throw new Error(
          `Input actions must be names of 1 to 40 characters, got ${JSON.stringify(action)}.`,
        );
      }
    }
    this.pendingInput = { actions: list, pointer: pointer && { x: pointer.x, y: pointer.y } };
  }

  /** Every change in input (and test cheats) so far. With the seed, this replays the run. */
  get inputLog(): InputLogEntry[] {
    return this.log.map((e) => ({
      step: e.step,
      actions: [...e.actions],
      ...(e.pointer && { pointer: { ...e.pointer } }),
      ...(e.cheats && { cheats: { ...e.cheats } }),
      ...(e.teleport && { teleport: { ...e.teleport } }),
    }));
  }

  /** Test cheats in effect. */
  get cheats(): Readonly<Cheats> {
    return this.cheatState;
  }

  /** Switches a test cheat on or off from the next step on. Recorded in the input log. */
  setCheat(name: keyof Cheats, on: boolean): void {
    if (!(CHEAT_NAMES as readonly string[]).includes(name)) {
      throw new Error(`Unknown cheat ${JSON.stringify(name)}. Cheats: ${CHEAT_NAMES.join(', ')}.`);
    }
    if (typeof on !== 'boolean') throw new Error(`Cheat ${name} must be true or false.`);
    this.pendingCheats[name] = on;
  }

  /** Moves the player to world position (`x`, `y`) at the next step. Recorded in the input log. */
  teleportPlayer(x: number, y: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`teleport: x and y must be numbers, got (${String(x)}, ${String(y)}).`);
    }
    this.pendingTeleport = { x, y };
  }

  /** The player's entity in the current scene, if it is alive. */
  get player(): Readonly<EntityState> | undefined {
    return this.entities.find((e) => e.entity === this.manifest.player);
  }

  /** `playing`, `won` or `lost`. */
  get status(): GameStatus {
    return this.gameStatus;
  }

  /** The win rule for the current scene (its own, or the game's). */
  get winRule(): WinRule {
    return this.scene.win ?? this.manifest.rules.win;
  }

  /**
   * Advances the game by one fixed step, in this order: apply input, move the player (its
   * movement block, solids, scene edges), patrols, chasers, followers, move other entities by their velocity,
   * remove strays far outside the scene, spawners, player contacts (collect, hazards, goal),
   * `collide` hooks, due timers, `update` hooks, `every` hooks, then win/lose checks.
   * Does nothing once the game is won or lost.
   */
  step(): void {
    if (this.gameStatus !== 'playing') return;
    this.stepCount++;
    this.applyPending();
    const moved = this.movePlayer();
    this.runPatrols();
    this.runChasers();
    this.runFollowers();
    for (const e of this.entities) {
      if (e === moved) continue;
      e.x += e.vx * STEP_SECONDS;
      e.y += e.vy * STEP_SECONDS;
    }
    this.removeStrays();
    this.updateCamera(false);
    this.advanceMessages();
    this.runSpawners();
    this.runShooters();
    this.runBlaster();
    this.shotsHit();
    this.runWaves();
    this.runMagnet();
    this.playerContacts();
    this.collideHooks();
    if (this.gameStatus !== 'playing') return;
    this.timers.run(
      this.stepCount,
      this.context,
      this.onScriptError && ((error) => this.onScriptError!(error, '(timer)')),
    );
    this.runHooks('update');
    this.runHooks('every');
    this.checkEnd();
  }

  /**
   * Runs the player's movement block and moves the player, stopping at solids and the scene
   * edges. Returns the player (already moved), or undefined if it isn't in the scene.
   */
  private movePlayer(): EntityState | undefined {
    const player = this.entities.find((e) => e.entity === this.manifest.player);
    if (!player) return undefined;
    const pressed = (a: string) => this.held.has(a) && !this.previouslyHeld.has(a);
    const input: MoveInput = {
      left: this.held.has('left'),
      right: this.held.has('right'),
      up: this.held.has('up'),
      down: this.held.has('down'),
      upPressed: pressed('up'),
      primaryPressed: pressed('primary'),
      pointer: this.worldPointer(),
    };
    const found = this.manifest.entities[player.entity]!.behaviors.find((b) =>
      MOVEMENT_TYPES.has(b.type),
    ) as Parameters<typeof boostMovement>[0] | undefined;
    const behavior = found && boostMovement(found, this.activeEffects());
    let next: { vx: number; vy: number; state?: MoverState } | undefined;
    switch (behavior?.type) {
      case 'flying':
        next = flyingVelocity(behavior, player, input);
        break;
      case 'platformer':
        next = platformerVelocity(behavior, player, input, this.mover);
        break;
      case 'auto-runner':
        next = autoRunnerVelocity(behavior, player, input, this.mover);
        break;
      case 'top-down':
        next = topDownVelocity(behavior, player, input);
        break;
      case 'tap-to-move':
        next = tapToMoveVelocity(behavior, player, input, this.mover);
        break;
    }
    if (next) {
      player.vx = next.vx;
      player.vy = next.vy;
      if (next.state) this.mover = next.state;
    }
    // Just hurt: the push away wins over the controls for a moment (see hurtPlayer).
    if (this.knock && this.stepCount < this.knock.untilStep) {
      player.vx = this.knock.vx;
      if (behavior?.type === 'top-down' || behavior?.type === 'tap-to-move')
        player.vy = this.knock.vy;
    } else this.knock = undefined;
    // On a shaped ground the hero walks over the land and the solid things on it in 3D
    // (Rapier, `ground.ts`): their sides stop it and their tops hold it up. Elsewhere solids
    // block in the plane.
    const ground = this.scene.ground;
    const walks = ground && (behavior?.type === 'top-down' || behavior?.type === 'tap-to-move');
    const solids: SolidBox[] = [];
    const standing: StandingBox[] = [];
    for (const e of this.entities) {
      const solid = e === player ? undefined : this.behaviorOf(e, 'solid');
      if (solid && walks) {
        const template = this.manifest.entities[e.entity];
        const kind =
          template?.asset === undefined ? undefined : this.manifest.assets[template.asset]?.kind;
        standing.push({
          id: e.id,
          x: e.x,
          y: e.y,
          width: e.width,
          depth: e.height,
          tall: standingHeight(kind, e.width, e.height),
        });
      } else if (solid)
        solids.push({
          x: e.x,
          y: e.y,
          width: e.width,
          height: e.height,
          oneWay: solid.oneWay ?? false,
        });
    }
    const result = moveAndCollide(
      player,
      player.vx * STEP_SECONDS,
      player.vy * STEP_SECONDS,
      solids,
      this.sceneSize,
    );
    // On a shaped ground the hero walks over the land: up gentle slopes, not up steep ones,
    // never off its edges, onto low solid things and along their tops.
    if (walks) {
      this.walker ??= new GroundWalker(ground, this.sceneSize, player, STEP_SECONDS);
      const walked = this.walker.move(player, result, standing);
      result.x = walked.x;
      result.y = walked.y;
      player.z = walked.z;
    }
    player.x = result.x;
    player.y = result.y;
    if ((result.onGround && player.vy > 0) || (result.hitCeiling && player.vy < 0)) player.vy = 0;
    if (result.hitWall) player.vx = 0;
    this.mover = afterMove(this.mover, result.onGround);
    return player;
  }

  /** Sets each patrolling entity's velocity for this step. */
  private runPatrols(): void {
    for (const e of this.entities) {
      const state = this.patrols.get(e.id);
      const patrol = state && this.behaviorOf(e, 'patrol');
      if (!state || !patrol) continue;
      const alongY = patrol.axis === 'y';
      const next = patrolVelocity(patrol, alongY ? e.y : e.x, state);
      this.patrols.set(e.id, next.state);
      if (alongY) e.vy = next.velocity;
      else e.vx = next.velocity;
    }
  }

  /**
   * Chasers head for the player while it is in range (patrol, if any, takes over otherwise).
   * One that just hurt the player holds back while the player is safe (see hurtPlayer).
   */
  private runChasers(): void {
    const player = this.entities.find((e) => e.entity === this.manifest.player);
    for (const e of this.entities) {
      const chase = e === player ? undefined : this.behaviorOf(e, 'chase');
      if (!chase) continue;
      const rest = this.chaserRests.get(e.id);
      if (rest && this.stepCount < rest.untilStep) {
        const pushed = this.stepCount < rest.pushUntilStep;
        e.vx = pushed ? rest.vx : 0;
        e.vy = pushed ? rest.vy : 0;
        continue;
      }
      if (rest) this.chaserRests.delete(e.id);
      const v = chaseVelocity(chase, e, player);
      if (v) {
        e.vx = v.x;
        e.vy = v.y;
      } else if (!this.patrols.has(e.id)) {
        e.vx = 0;
        e.vy = 0;
      }
    }
  }

  /**
   * Followers (pets, friends) go along behind the player in a line, in spawn order: the first
   * behind the player, each next one behind the one before (see follow.ts).
   */
  private runFollowers(): void {
    const player = this.entities.find((e) => e.entity === this.manifest.player);
    const followers = this.entities.filter(
      (e) => e !== player && this.behaviorOf(e, 'follow') !== undefined,
    );
    if (followers.length === 0) return;
    if (!player) {
      for (const e of followers) e.vx = e.vy = 0;
      return;
    }
    const move = this.manifest.entities[player.entity]!.behaviors.find((b) =>
      MOVEMENT_TYPES.has(b.type),
    )?.type;
    const view: FollowView =
      move === 'top-down' || move === 'tap-to-move' ? 'walk' : move === 'flying' ? 'air' : 'side';
    if (view === 'side' && (this.mover.grounded || this.followFloor === undefined))
      this.followFloor = player.y + player.height / 2;
    const ground = view === 'walk' ? this.scene.ground : undefined;
    const size = this.sceneSize;
    let leader: EntityState = player;
    for (const e of followers) {
      const follow = this.behaviorOf(e, 'follow')!;
      const heading = headingOf(leader, view, this.headings.get(leader.id) ?? startHeading(view));
      this.headings.set(leader.id, heading);
      let spot = followSpot(follow, e, leader, heading, view, size, this.followFloor);
      // On a shaped ground, a place with no land (a pond, the island's edge) won't do: beside
      // the leader instead, else it waits where it is.
      if (ground && groundHeight(ground, size, spot.x, spot.y) === null) {
        const sides = [
          { x: -heading.y, y: heading.x },
          { x: heading.y, y: -heading.x },
        ].map((side) => followSpot(follow, e, leader, side, view, size));
        const onLand = sides.find((p) => groundHeight(ground, size, p.x, p.y) !== null);
        spot = onLand ?? { x: e.x, y: e.y };
      }
      const next = followMove(follow, e, spot, leader);
      if (next.hop) {
        e.x = next.hop.x;
        e.y = next.hop.y;
      }
      e.vx = next.vx;
      e.vy = next.vy;
      leader = e;
    }
  }

  /** Shooters fire a projectile every `every` seconds. */
  private runShooters(): void {
    const player = this.entities.find((e) => e.entity === this.manifest.player);
    for (const e of [...this.entities]) {
      const next = this.shooters.get(e.id);
      const shoot = next === undefined ? undefined : this.behaviorOf(e, 'shoot');
      if (next === undefined || !shoot || this.stepCount < next) continue;
      this.shooters.set(e.id, this.stepCount + secondsToSteps(shoot.every));
      const v = aimVelocity(shoot, e, player);
      const bullet = this.spawn(shoot.projectile, e.x, e.y);
      bullet.vx = v.x;
      bullet.vy = v.y;
      this.projectiles.add(bullet.id);
    }
  }

  /** The player's blaster fires on its own every `every` seconds. */
  private runBlaster(): void {
    const player = this.entities.find((e) => e.entity === this.manifest.player);
    const blaster = player && this.behaviorOf(player, 'blaster');
    if (!player || !blaster || this.stepCount < this.blasterNext) return;
    this.blasterNext = this.stepCount + secondsToSteps(blaster.every ?? BLASTER_DEFAULT_EVERY);
    const speed = blaster.speed ?? BLASTER_DEFAULT_SPEED;
    let v = { x: 0, y: -speed };
    switch (blaster.aim ?? 'up') {
      case 'down':
        v = { x: 0, y: speed };
        break;
      case 'left':
        v = { x: -speed, y: 0 };
        break;
      case 'right':
        v = { x: speed, y: 0 };
        break;
      case 'nearest': {
        let best: EntityState | undefined;
        for (const e of this.entities) {
          if (!this.behaviorOf(e, 'defeatable')) continue;
          if (
            !best ||
            Math.hypot(e.x - player.x, e.y - player.y) <
              Math.hypot(best.x - player.x, best.y - player.y)
          ) {
            best = e;
          }
        }
        if (!best) return; // Nothing to aim at: hold fire.
        const d = Math.hypot(best.x - player.x, best.y - player.y) || 1;
        v = { x: ((best.x - player.x) / d) * speed, y: ((best.y - player.y) / d) * speed };
        break;
      }
      case 'up':
        break;
    }
    const shot = this.spawn(blaster.projectile, player.x, player.y);
    shot.vx = v.x;
    shot.vy = v.y;
    this.playerShots.add(shot.id);
    this.emitSound(blaster.sfx);
  }

  /** Blaster shots defeat what they hit (if it can be shot) and disappear. */
  private shotsHit(): void {
    for (const shot of [...this.entities]) {
      if (!this.playerShots.has(shot.id)) continue;
      const body = this.bodyOf(shot);
      const target = this.entities.find((e) => {
        const d = this.behaviorOf(e, 'defeatable');
        return (
          d !== undefined &&
          (d.by ?? ['stomp', 'shot']).includes('shot') &&
          overlaps(body, this.bodyOf(e))
        );
      });
      if (!target) continue;
      this.despawn(shot.id);
      this.defeat(target);
    }
  }

  /** Removes a defeated entity, adds its points, counts it and fires `defeat` hooks. */
  private defeat(entity: EntityState): void {
    const d = this.behaviorOf(entity, 'defeatable');
    if (!this.despawn(entity.id)) return;
    this.currentScore += d?.points ?? 1;
    this.defeated[entity.entity] = (this.defeated[entity.entity] ?? 0) + 1;
    this.emitSound(d?.sfx);
    this.emitBurst(entity, '#ff6b6b');
    for (const hook of this.manifest.hooks) {
      if (hook.on === 'defeat' && hook.entity === entity.entity) {
        this.callScript(hook.script, { entity: { ...entity } });
      }
    }
  }

  /** Waves blocks send their groups on schedule. */
  private runWaves(): void {
    for (const e of [...this.entities]) {
      const entry = this.waves.get(e.id);
      const waves = entry && this.behaviorOf(e, 'waves');
      if (!entry || !waves) continue;
      const result = wavesStep(waves, entry.state, this.stepCount);
      entry.state = result.state;
      if (!result.send) continue;
      const alive = new Set(this.entities.map((o) => o.id));
      entry.made = entry.made.filter((id) => alive.has(id));
      if (entry.made.length >= WAVES_MAX_ALIVE) continue;
      const area = waves.area;
      const x = area ? this.rng.range(area.x, area.x + area.width) : e.x;
      const y = area ? this.rng.range(area.y, area.y + area.height) : e.y;
      entry.made.push(this.spawn(waves.entity, x, y).id);
    }
  }

  /** With a magnet, nearby collectibles fly to the player. */
  private runMagnet(): void {
    if (!this.effectActive('magnet')) return;
    const player = this.entities.find((e) => e.entity === this.manifest.player);
    if (!player) return;
    const stepDistance = MAGNET_SPEED * STEP_SECONDS;
    for (const e of this.entities) {
      if (!this.behaviorOf(e, 'collectible')) continue;
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d > MAGNET_RANGE || d === 0) continue;
      const move = Math.min(d, stepDistance);
      e.x += (dx / d) * move;
      e.y += (dy / d) * move;
    }
  }

  private effectActive(effect: TimedEffect): boolean {
    return (this.effects.get(effect) ?? 0) > this.stepCount;
  }

  private activeEffects(): Set<TimedEffect> {
    return new Set([...this.effects.keys()].filter((e) => this.effectActive(e)));
  }

  /**
   * A spot `around.min` to `around.max` pixels from the player, mostly the way it's heading (or
   * anywhere round it when it stands still), inside the scene and on ground; null if a few tries
   * find none.
   */
  private aheadOf(
    player: { x: number; y: number; vx: number; vy: number },
    around: { min: number; max: number },
    /** Half the size of what goes there: it is kept this far clear of solid things. */
    clear = 0,
  ): { x: number; y: number } | null {
    const moving = Math.hypot(player.vx, player.vy) > 1;
    const heading = moving ? Math.atan2(player.vy, player.vx) : 0;
    for (let i = 0; i < 8; i++) {
      const spread = moving ? Math.PI * 0.6 : Math.PI;
      const angle = heading + this.rng.range(-spread, spread);
      const d = this.rng.range(around.min, around.max);
      const x = player.x + Math.cos(angle) * d;
      const y = player.y + Math.sin(angle) * d;
      const size = this.sceneSize;
      if (x < 0 || y < 0 || x > size.width || y > size.height) continue;
      const ground = this.scene.ground;
      if (ground && groundHeight(ground, size, x, y) === null) continue;
      if (this.insideSolid(x, y, clear)) continue;
      return { x, y };
    }
    return null;
  }

  /**
   * True if (x, y) is inside a solid thing (a `solid` entity, or a solid piece of a walk-around
   * world's scattered scenery: a house's post, a tree's trunk), or closer to one than `clear`:
   * something put there would be out of the hero's reach.
   */
  private insideSolid(x: number, y: number, clear: number): boolean {
    for (const e of this.entities)
      if (
        e.entity !== this.manifest.player &&
        this.behaviorOf(e, 'solid') &&
        Math.abs(x - e.x) < e.width / 2 + clear &&
        Math.abs(y - e.y) < e.height / 2 + clear
      )
        return true;
    const ground = this.scene.ground;
    return (
      ground !== undefined && insideScenery(ground, this.sceneSize, this.sceneryClear, x, y, clear)
    );
  }

  /** Spawners make a copy every `every` seconds while fewer than `max` of theirs are alive. */
  private runSpawners(): void {
    // Copy: spawning adds entities while we loop.
    for (const e of [...this.entities]) {
      const state = this.spawners.get(e.id);
      const spawner = state && this.behaviorOf(e, 'spawner');
      if (!state || !spawner || this.stepCount < state.nextStep) continue;
      state.nextStep = this.stepCount + secondsToSteps(spawner.every);
      const alive = new Set(this.entities.map((other) => other.id));
      state.made = state.made.filter((id) => alive.has(id));
      const around = spawner.around;
      const player = this.player;
      if (around && player) {
        // Copies left far behind make room for new ones ahead.
        for (const id of state.made) {
          const copy = this.entities.find((o) => o.id === id);
          if (copy && Math.hypot(copy.x - player.x, copy.y - player.y) > around.max * 2.5)
            this.despawn(copy.id);
        }
        const kept = new Set(this.entities.map((other) => other.id));
        state.made = state.made.filter((id) => kept.has(id));
      }
      if (state.made.length >= (spawner.max ?? SPAWNER_DEFAULT_MAX)) continue;
      const area = spawner.area;
      const size = this.manifest.entities[spawner.entity]?.size ?? DEFAULT_ENTITY_SIZE;
      const box = boxIn(this.manifest, spawner.entity, { x: 0, y: 0 }, size);
      const clear = Math.max(box.width, box.height) / 2;
      let x = area ? this.rng.range(area.x, area.x + area.width) : e.x;
      let y = area ? this.rng.range(area.y, area.y + area.height) : e.y;
      // A few more tries for a spot in the area that isn't inside a solid thing.
      for (let i = 0; area && !around && i < 7 && this.insideSolid(x, y, clear); i++) {
        x = this.rng.range(area.x, area.x + area.width);
        y = this.rng.range(area.y, area.y + area.height);
      }
      if (around && player) {
        const at = this.aheadOf(player, around, clear);
        if (!at) continue;
        ({ x, y } = at);
      }
      const copy = this.spawn(spawner.entity, x, y);
      copy.vx = spawner.velocity?.x ?? 0;
      copy.vy = spawner.velocity?.y ?? 0;
      state.made.push(copy.id);
    }
  }

  /**
   * Sounds, sparkle bursts and music changes since the last call (the renderer plays them).
   * They are outputs only: draining them never changes the game.
   */
  drainEvents(): WorldEvents {
    const events = this.pendingEvents;
    this.pendingEvents = { sounds: [], bursts: [] };
    return events;
  }

  private emitSound(slot: string | undefined): void {
    if (slot === undefined) return;
    this.pendingEvents.sounds.push(slot);
    this.soundCounts[slot] = (this.soundCounts[slot] ?? 0) + 1;
  }

  private emitBurst(at: { x: number; y: number }, color: string): void {
    if (this.pendingEvents.bursts.length < 50)
      this.pendingEvents.bursts.push({ x: at.x, y: at.y, color });
  }

  /** Shows the next queued message when the current one is over. */
  private advanceMessages(): void {
    if (this.messageNow && this.stepCount < this.messageNow.untilStep) return;
    const next = this.messages.shift();
    this.messageNow = next ? { text: next.text, untilStep: this.stepCount + next.steps } : null;
  }

  /** How far below the scene the camera may look (screen pixels): see GROUND_BAND. */
  get groundBand(): number {
    const movement = this.manifest.entities[this.manifest.player]?.behaviors.find((b) =>
      MOVEMENT_TYPES.has(b.type),
    )?.type;
    return movement === 'platformer' || movement === 'auto-runner' ? GROUND_BAND : 0;
  }

  /** Camera view's top-left corner in world pixels. */
  get camera(): Point {
    return { ...this.cam };
  }

  /** The pointer in world pixels (screen pixels plus the camera), or null. */
  worldPointer(): Point | null {
    return this.pointer && { x: this.pointer.x + this.cam.x, y: this.pointer.y + this.cam.y };
  }

  /**
   * Moves the camera toward the scene's `camera.follow` entity (centered), never showing
   * outside the scene. `snap` jumps straight there (scene start); otherwise it eases.
   */
  private updateCamera(snap: boolean): void {
    const follow = this.scene.camera?.follow;
    const target =
      follow === undefined ? undefined : this.entities.find((e) => e.entity === follow);
    const band = this.groundBand;
    if (!target) {
      // A scene without a camera stays put, lifted above the buttons in side-on games.
      if (snap) this.cam = { x: 0, y: band };
      return;
    }
    const view = displaySize(this.manifest);
    const { width, height } = this.sceneSize;
    const clamp = (v: number, max: number) => Math.min(Math.max(0, max), Math.max(0, v));
    const want = {
      x: clamp(target.x - view.width / 2, width - view.width),
      y: clamp(target.y - view.height / 2, height - view.height + band),
    };
    const ease = (from: number, to: number) => {
      const next = from + (to - from) * CAMERA_EASE;
      return Math.abs(to - next) < 0.5 ? to : next;
    };
    this.cam = snap ? want : { x: ease(this.cam.x, want.x), y: ease(this.cam.y, want.y) };
  }

  /** Removes entities (never the player) that drifted far outside the scene. */
  private removeStrays(): void {
    const { width, height } = this.sceneSize;
    const m = STRAY_MARGIN;
    const strays = this.entities.filter(
      (e) =>
        e.entity !== this.manifest.player &&
        (e.x + e.width / 2 < -m ||
          e.x - e.width / 2 > width + m ||
          e.y + e.height / 2 < -m ||
          e.y - e.height / 2 > height + m),
    );
    for (const e of strays) this.despawn(e.id);
  }

  private bodyOf(e: EntityState): Body {
    const shape = this.manifest.entities[e.entity]?.body ?? 'rect';
    return { x: e.x, y: e.y, width: e.width, height: e.height, shape };
  }

  private behaviorOf<T extends Behavior['type']>(
    e: EntityState,
    type: T,
  ): Extract<Behavior, { type: T }> | undefined {
    return this.manifest.entities[e.entity]?.behaviors.find(
      (b): b is Extract<Behavior, { type: T }> => b.type === type,
    );
  }

  /** What the player touches this step: collectibles, hazards and the goal. */
  private playerContacts(): void {
    const player = this.entities.find((e) => e.entity === this.manifest.player);
    if (!player) return;
    const playerBody = this.bodyOf(player);
    const win = this.winRule;
    // Copy: collecting removes entities while we loop.
    for (const other of [...this.entities]) {
      if (other === player || !overlaps(playerBody, this.bodyOf(other))) continue;
      if (this.playerShots.has(other.id)) continue; // The player's own shots.
      // Stomp: falling onto a defeatable enemy from above defeats it and bounces the player.
      const defeatable = this.behaviorOf(other, 'defeatable');
      if (
        defeatable &&
        (defeatable.by ?? ['stomp', 'shot']).includes('stomp') &&
        player.vy > 0 &&
        player.y < other.y - other.height / 4
      ) {
        this.defeat(other);
        player.vy = -STOMP_BOUNCE;
        continue;
      }
      if (win.type === 'reach-goal' && other.entity === win.entity) this.goalReached = true;
      const collectible = this.behaviorOf(other, 'collectible');
      if (collectible) {
        const double = this.effectActive('double-points') ? 2 : 1;
        this.collect(other, (collectible.points ?? 1) * double);
      }
      const powerUp = this.behaviorOf(other, 'power-up');
      if (powerUp && this.collect(other, 0)) {
        if (powerUp.effect === 'extra-life') {
          if (this.livesLeft !== null) this.livesLeft = Math.min(MAX_LIVES, this.livesLeft + 1);
        } else {
          const seconds = powerUp.seconds ?? POWER_UP_DEFAULT_SECONDS;
          this.effects.set(powerUp.effect, this.stepCount + secondsToSteps(seconds));
        }
      }
      const hazard = this.behaviorOf(other, 'hazard');
      if (hazard) {
        if (this.hurtPlayer(hazard.effect ?? 'lose-life', other)) this.emitSound(hazard.sfx);
        // Projectiles vanish when they hit the player.
        if (this.projectiles.has(other.id)) this.despawn(other.id);
      }
      if (this.gameStatus !== 'playing') return;
    }
  }

  /** Removes a collected entity, adds points, counts it and fires collect hooks. */
  private collect(entity: EntityState, points: number): boolean {
    if (!this.despawn(entity.id)) return false;
    this.currentScore += points;
    this.collected[entity.entity] = (this.collected[entity.entity] ?? 0) + 1;
    const template = this.manifest.entities[entity.entity];
    const pickup = template?.behaviors.find(
      (b) => b.type === 'collectible' || b.type === 'power-up',
    );
    this.emitSound(pickup && 'sfx' in pickup ? pickup.sfx : undefined);
    this.emitBurst(entity, '#ffd43b');
    for (const hook of this.manifest.hooks) {
      if (hook.on === 'collect' && hook.entity === entity.entity) {
        this.callScript(hook.script, { entity: { ...entity } });
      }
    }
    return true;
  }

  /**
   * Returns true if the player was actually hurt. Every game hurts the same way: a life goes,
   * the player is pushed away from what hurt it (`source`) so it isn't hurt again on the spot,
   * and it can't be hurt for a moment (`HIT_INVULNERABLE_SECONDS`) while it flashes. A chaser
   * that hurt it holds back for that moment too, so it doesn't follow the hero and sit on it.
   */
  private hurtPlayer(effect: 'lose-life' | 'lose-game', source?: EntityState): boolean {
    const shielded = this.effectActive('shield');
    if (this.cheatState.invincible || shielded || this.stepCount < this.invulnerableUntilStep) {
      return false;
    }
    if (effect === 'lose-game' || this.livesLeft === null) {
      this.end('lost', 'hazard');
      return true;
    }
    this.livesLeft--;
    this.invulnerableUntilStep = this.stepCount + secondsToSteps(HIT_INVULNERABLE_SECONDS);
    const player = this.entities.find((e) => e.entity === this.manifest.player);
    if (player) {
      this.emitBurst(player, '#ffffff');
      if (source) this.pushAway(player, source);
    }
    this.runEventHooks('life-lost');
    if (this.livesLeft <= 0) this.end('lost', 'out-of-lives');
    return true;
  }

  /**
   * Pushes the hurt player away from what hurt it, through the usual movement (walls, the
   * ground's edges and slopes still stop it). Walk-around games slide back along the floor;
   * side-on games bounce up (and back, when the player steers itself).
   */
  private pushAway(player: EntityState, source: EntityState): void {
    const movement = this.manifest.entities[player.entity]?.behaviors.find((b) =>
      MOVEMENT_TYPES.has(b.type),
    )?.type;
    let dx = player.x - source.x;
    let dy = player.y - source.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-6) {
      // Right on top of it: back the way it came, else toward the camera.
      const speed = Math.hypot(player.vx, player.vy);
      [dx, dy] = speed > 1e-6 ? [-player.vx / speed, -player.vy / speed] : [0, 1];
    } else [dx, dy] = [dx / length, dy / length];
    const distance =
      (Math.max(player.width, player.height) + Math.max(source.width, source.height)) / 2 +
      KNOCKBACK_CLEARANCE;
    const speed = distance / KNOCKBACK_SECONDS;
    const steps = secondsToSteps(KNOCKBACK_SECONDS);
    // A chaser that hurt it backs off the other way and waits while the hero is safe, so it
    // doesn't follow the hero and sit on it (and a hero against a wall still gets room).
    if (this.behaviorOf(source, 'chase'))
      this.chaserRests.set(source.id, {
        untilStep: this.invulnerableUntilStep,
        pushUntilStep: this.stepCount + steps,
        vx: -dx * speed * CHASER_KNOCKBACK,
        vy: -dy * speed * CHASER_KNOCKBACK,
      });
    if (movement === 'top-down' || movement === 'tap-to-move') {
      this.knock = { untilStep: this.stepCount + steps, vx: dx * speed, vy: dy * speed };
      // A tap target behind the danger would walk the hero straight back into it.
      if (movement === 'tap-to-move') this.mover = newMoverState();
      return;
    }
    player.vy = -KNOCKBACK_BOUNCE;
    if (movement === 'platformer')
      this.knock = {
        untilStep: this.stepCount + steps,
        vx: Math.sign(dx || 1) * speed * 0.6,
        vy: 0,
      };
  }

  /** Fires each `collide` hook once when a pair starts touching. */
  private collideHooks(): void {
    const now = new Set<string>();
    this.manifest.hooks.forEach((hook, index) => {
      if (hook.on !== 'collide') return;
      for (const a of this.entities) {
        if (a.entity !== hook.a) continue;
        for (const b of this.entities) {
          if (b === a || b.entity !== hook.b || !overlaps(this.bodyOf(a), this.bodyOf(b))) continue;
          const key = `${index}:${a.id}:${b.id}`;
          now.add(key);
          if (!this.contacts.has(key)) this.callScript(hook.script, { a: { ...a }, b: { ...b } });
        }
      }
    });
    this.contacts = now;
  }

  private progress(): SceneProgress {
    return {
      sceneSteps: this.stepCount - this.sceneStartStep,
      score: this.currentScore,
      collected: this.collected,
      defeated: this.defeated,
      goalReached: this.goalReached,
    };
  }

  /** Loses on time/lives; otherwise a met win rule moves to the next scene or wins the game. */
  private checkEnd(): void {
    if (this.gameStatus !== 'playing') return;
    const progress = this.progress();
    const reason = loseReason(this.manifest.rules, progress, this.livesLeft);
    if (reason) {
      this.end('lost', reason);
      return;
    }
    const won = isWinMet(this.winRule, progress);
    if (this.peekSteps !== null) {
      // Sneak peek: the first level is all there is, and time is capped.
      if (won) return this.endPeek('level-done');
      if (this.stepCount >= this.peekSteps) return this.endPeek('time');
    }
    if (!won) return;
    if (this.currentSceneIndex + 1 < this.manifest.scenes.length) {
      this.loadScene(this.currentSceneIndex + 1);
    } else {
      this.end('won', null);
    }
  }

  /** Calls a script function with `event` as `context.event` while it runs. */
  private callScript(name: string, event: HookEvent | null): void {
    const previous = this.currentEvent;
    this.currentEvent = event;
    try {
      this.scripts[name]!(this.context);
    } catch (error) {
      if (!this.onScriptError) throw error;
      this.onScriptError(error, name);
    } finally {
      this.currentEvent = previous;
    }
  }

  private endPeek(reason: PeekEndReason): void {
    if (this.gameStatus !== 'playing') return;
    this.gameStatus = 'peek-over';
    this.peekReason = reason;
  }

  private end(status: 'won' | 'lost', reason: LoseReason | null): void {
    if (this.gameStatus !== 'playing') return;
    this.gameStatus = status;
    this.lostBecause = reason;
    this.runEventHooks(status === 'won' ? 'win' : 'lose');
  }

  private runEventHooks(on: EventHook['on']): void {
    for (const hook of this.manifest.hooks) {
      if (hook.on === on) this.callScript(hook.script, null);
    }
  }

  /** Applies input, cheats and teleports set since the last step, and logs any change. */
  private applyPending(): void {
    this.previouslyHeld = this.held;
    let changed = false;
    if (this.pendingInput !== undefined) {
      const { actions, pointer } = this.pendingInput;
      this.pendingInput = undefined;
      if (!sameActions(actions, this.held) || !samePoint(pointer, this.pointer)) {
        this.held = new Set(actions);
        this.pointer = pointer;
        changed = true;
      }
    }
    const cheats: Partial<Cheats> = {};
    for (const name of CHEAT_NAMES) {
      const on = this.pendingCheats[name];
      if (on !== undefined && on !== this.cheatState[name]) cheats[name] = on;
    }
    this.pendingCheats = {};
    const hasCheats = Object.keys(cheats).length > 0;
    if (hasCheats) this.cheatState = { ...this.cheatState, ...cheats };
    const teleport = this.pendingTeleport;
    this.pendingTeleport = undefined;
    if (teleport) {
      const player = this.entities.find((e) => e.entity === this.manifest.player);
      if (player) {
        player.x = teleport.x;
        player.y = teleport.y;
      }
    }
    if (changed || hasCheats || teleport) {
      this.log.push({
        step: this.stepCount,
        actions: [...this.held].sort(),
        ...(this.pointer && { pointer: { ...this.pointer } }),
        ...(hasCheats && { cheats }),
        ...(teleport && { teleport }),
      });
    }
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
      pointer: this.pointer && { ...this.pointer },
      camera: { ...this.cam },
      cheats: { ...this.cheatState },
      status: this.gameStatus,
      loseReason: this.lostBecause,
      peekSecondsLeft:
        this.peekSteps === null
          ? null
          : Math.max(0, Math.ceil((this.peekSteps - this.stepCount) * STEP_SECONDS - 1e-9)),
      peekEndReason: this.peekReason,
      score: this.currentScore,
      lives: this.livesLeft,
      invulnerable: this.stepCount < this.invulnerableUntilStep,
      grounded: this.mover.grounded,
      message: this.messageNow?.text ?? null,
      sounds: { ...this.soundCounts },
      scriptState: { ...this.scriptState },
      powerUps: Object.fromEntries(
        [...this.activeEffects()].map((e) => [
          e,
          Math.ceil(((this.effects.get(e) ?? 0) - this.stepCount) * STEP_SECONDS - 1e-9),
        ]),
      ),
      collected: { ...this.collected },
      defeated: { ...this.defeated },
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
      this.callScript(hook.script, null);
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
      get scene() {
        return { ...world.sceneSize };
      },
      get area() {
        const ground = world.scene.ground;
        return {
          ...(ground ? landArea(ground, world.sceneSize) : { x: 0, y: 0, ...world.sceneSize }),
        };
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
        get pointer() {
          return world.worldPointer();
        },
      },
      get score() {
        return world.currentScore;
      },
      get lives() {
        return world.livesLeft;
      },
      get status() {
        return world.gameStatus;
      },
      get player() {
        const player = world.player;
        return player ? { ...player } : null;
      },
      spawn: (entity, x, y) => world.spawn(entity, x, y).id,
      despawn: (id) => world.despawn(id),
      say: (text, seconds = MESSAGE_SECONDS) => {
        if (typeof text !== 'string' || text.trim().length === 0 || text.length > 80) {
          throw new Error('say: text must be 1 to 80 characters.');
        }
        if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 30) {
          throw new Error('say: seconds must be more than 0 and at most 30.');
        }
        // A new message replaces whatever is showing.
        world.messages = [];
        world.messageNow = {
          text: text.trim(),
          untilStep: world.stepCount + secondsToSteps(seconds),
        };
      },
      playSound: (slot) => {
        if (world.manifest.assets[slot]?.kind !== 'sfx') {
          throw new Error(`playSound: ${JSON.stringify(slot)} is not an sfx slot.`);
        }
        world.emitSound(slot);
      },
      get event() {
        return world.currentEvent;
      },
      get state() {
        return world.scriptState;
      },
      entities: (name) =>
        world.entities
          .filter((e) => name === undefined || e.entity === name)
          .map((e) => ({ ...e })),
      entity: (id) => {
        const e = world.entities.find((x) => x.id === id);
        return e ? { ...e } : null;
      },
      setPosition: (id, x, y) => {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          throw new Error(
            `setPosition: x and y must be numbers, got (${String(x)}, ${String(y)}).`,
          );
        }
        const e = world.entities.find((x2) => x2.id === id);
        if (!e) return false;
        e.x = x;
        e.y = y;
        return true;
      },
      addScore: (points) => {
        if (!Number.isInteger(points) || Math.abs(points) > 1000) {
          throw new Error('addScore: points must be a whole number from -1000 to 1000.');
        }
        world.currentScore = Math.max(0, world.currentScore + points);
      },
      addLives: (lives) => {
        if (!Number.isInteger(lives) || Math.abs(lives) > 10) {
          throw new Error('addLives: lives must be a whole number from -10 to 10.');
        }
        if (world.livesLeft === null)
          throw new Error('addLives: this game has no lives (set rules.lives).');
        world.livesLeft = Math.min(MAX_LIVES, Math.max(0, world.livesLeft + lives));
        if (world.livesLeft === 0) world.end('lost', 'out-of-lives');
      },
      win: () => world.end('won', null),
      lose: () => world.end('lost', 'script'),
      burst: (x, y, color = '#ffd43b') => {
        if (!Number.isFinite(x) || !Number.isFinite(y))
          throw new Error('burst: x and y must be numbers.');
        if (!/^#[0-9a-fA-F]{6}$/.test(color))
          throw new Error('burst: color must look like "#ffcc00".');
        world.emitBurst({ x, y }, color);
      },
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

function samePoint(a: Point | null, b: Point | null): boolean {
  return a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y);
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
  const byStep = new Map(log.map((e) => [e.step, e]));
  for (let step = 1; step <= steps; step++) {
    const entry = byStep.get(step);
    if (entry) {
      world.setInput(entry.actions, entry.pointer ?? null);
      for (const [name, on] of Object.entries(entry.cheats ?? {})) {
        world.setCheat(name as keyof Cheats, on);
      }
      if (entry.teleport) world.teleportPlayer(entry.teleport.x, entry.teleport.y);
    }
    world.step();
  }
  return world;
}
