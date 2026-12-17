/**
 * Walking on a shaped ground (`scene.ground`) with Rapier, the physics engine (its
 * cross-platform deterministic build, so a replay from a seed and an input log matches on any
 * machine). The land's heights become a triangle mesh; the hero is a capsule moved by Rapier's
 * character controller, which climbs gentle slopes and small steps, stops at slopes steeper
 * than the ground's `maxSlope`, and stays on the ground going downhill. Where there is no land
 * (a negative height: the edge of an island, a pond) the hero can't go.
 *
 * Rapier's WebAssembly loads asynchronously: `loadGroundPhysics()` must finish before a world
 * with a shaped ground moves its player. `createGame` waits for it; Node code (QA bots, tests)
 * awaits it first.
 */
import type * as RapierModule from '@dimforge/rapier3d-deterministic-compat';
import type { Ground } from '@sparkplay/spec';
import {
  aroundPoint,
  endlessHeight,
  footprintBase,
  gridPoint,
  groundHeight,
  landArea,
  landHeight,
  type SceneSize,
} from './ground-shape.js';
import { sceneryPost, scatterSites } from './scatter.js';

/**
 * A solid thing placed on a walk-around ground (a `solid` entity: a crate, a wall): its
 * footprint on the floor (centered on x, y; `depth` is its box's height, which runs along the
 * floor) and how tall it stands (`standingHeight`, the height the view draws it). It sits on the
 * lowest ground under it (`footprintBase`), like the view draws it.
 */
export interface StandingBox {
  id: number;
  x: number;
  y: number;
  width: number;
  depth: number;
  tall: number;
}

type Rapier = typeof RapierModule;

let rapier: Rapier | undefined;
let loading: Promise<void> | undefined;

/** Loads Rapier (once). Safe to call many times. */
export function loadGroundPhysics(): Promise<void> {
  loading ??= import('@dimforge/rapier3d-deterministic-compat').then(async (module) => {
    await module.init();
    rapier = module;
  });
  return loading;
}

export function groundPhysicsLoaded(): boolean {
  return rapier !== undefined;
}

/** True if any scene of the manifest has a shaped ground. */
export function needsGroundPhysics(manifest: { scenes: readonly { ground?: unknown }[] }): boolean {
  return manifest.scenes.some((s) => s.ground !== undefined);
}

/** World pixels per physics unit (Rapier works best with sizes around 1). */
const PIXELS_PER_UNIT = 40;
/** Endless ground is made in square chunks this many world pixels across... */
const CHUNK = 1600;
/** ...with this many height points along each side (one every 100 px). */
const CHUNK_POINTS = 17;
/** Solid scenery is made in square chunks this many world pixels across, around the hero. */
const SCENERY_CHUNK = 1600;
/** How fast the hero falls when the ground drops away, in world pixels per second. */
const FALL_SPEED = 600;
/** The default steepest slope the hero walks up (degrees). */
export const DEFAULT_MAX_SLOPE = 40;

/** Moves one walker (the hero) over a shaped ground. One per world and scene. */
export class GroundWalker {
  private readonly world: RapierModule.World;
  private readonly body: RapierModule.RigidBody;
  private readonly collider: RapierModule.Collider;
  private readonly controller: RapierModule.KinematicCharacterController;
  /** From the capsule's center down to its feet (physics units). */
  private readonly feet: number;
  private heightNow = 0;
  /** Standing on the land after the last move (then only snapping keeps it there). */
  private grounded = true;

  constructor(
    private readonly ground: Ground,
    private readonly size: SceneSize,
    walker: { x: number; y: number; width: number; height: number },
    stepSeconds: number,
  ) {
    this.start = { x: walker.x, y: walker.y };
    if (!rapier)
      throw new Error(
        'This game has a shaped ground: call loadGroundPhysics() and wait for it before playing.',
      );
    const R = rapier;
    const k = 1 / PIXELS_PER_UNIT;
    const area = landArea(ground, size);
    this.origin = { x: area.x, y: area.y };
    this.world = new R.World({ x: 0, y: 0, z: 0 });
    this.world.timestep = stepSeconds;
    // The land: two triangles per grid cell that has land at all four corners.
    const { columns, rows, data } = ground.heights;
    const vertices = new Float32Array(columns * rows * 3);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < columns; c++) {
        const p = gridPoint(ground, size, c, r);
        const i = (r * columns + c) * 3;
        vertices[i] = (p.x - this.origin.x) * k;
        vertices[i + 1] = Math.max(0, data[r * columns + c]!) * k;
        vertices[i + 2] = (p.y - this.origin.y) * k;
      }
    const indices: number[] = [];
    for (let r = 0; r < rows - 1; r++)
      for (let c = 0; c < columns - 1; c++) {
        const a = r * columns + c;
        const b = a + 1;
        const d = a + columns;
        const e = d + 1;
        if ([a, b, d, e].some((v) => data[v]! < 0)) continue;
        indices.push(a, d, b, b, d, e);
      }
    if (indices.length > 0)
      this.world.createCollider(R.ColliderDesc.trimesh(vertices, new Uint32Array(indices)));
    // The ground around the land (an expansive world): left out where the land has land.
    const around = ground.around;
    if (around) {
      const points = new Float32Array(around.columns * around.rows * 3);
      for (let r = 0; r < around.rows; r++)
        for (let c = 0; c < around.columns; c++) {
          const p = aroundPoint(around, size, c, r);
          const i = (r * around.columns + c) * 3;
          points[i] = (p.x - this.origin.x) * k;
          points[i + 1] = around.data[r * around.columns + c]! * k;
          points[i + 2] = (p.y - this.origin.y) * k;
        }
      const cells: number[] = [];
      for (let r = 0; r < around.rows - 1; r++)
        for (let c = 0; c < around.columns - 1; c++) {
          const a = r * around.columns + c;
          const p = aroundPoint(around, size, c + 0.5, r + 0.5);
          if (landHeight(ground, size, p.x, p.y) !== null) continue;
          cells.push(
            a,
            a + around.columns,
            a + 1,
            a + 1,
            a + around.columns,
            a + around.columns + 1,
          );
        }
      if (cells.length > 0)
        this.world.createCollider(R.ColliderDesc.trimesh(points, new Uint32Array(cells)));
    }
    // Endless ground: only the chunks around the hero, made as it walks (see `keepChunksAround`).
    if (ground.endless) this.keepChunksAround(walker.x, walker.y);
    // Scenery you bump into (trees, rocks, houses), near the hero (see `keepSceneryAround`).
    this.keepSceneryAround(walker.x, walker.y);
    // The hero: a capsule about as wide as its box.
    const radius = (Math.min(walker.width, walker.height) / 2) * 0.8 * k;
    const half = radius * 0.5;
    this.feet = half + radius;
    this.radius = radius / k;
    this.step = radius * 0.6;
    const start = groundHeight(ground, size, walker.x, walker.y) ?? 0;
    this.heightNow = start;
    this.body = this.world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(
        (walker.x - this.origin.x) * k,
        start * k + this.feet + 0.02,
        (walker.y - this.origin.y) * k,
      ),
    );
    this.collider = this.world.createCollider(R.ColliderDesc.capsule(half, radius), this.body);
    this.controller = this.world.createCharacterController(0.01);
    const slope = ((ground.maxSlope ?? DEFAULT_MAX_SLOPE) * Math.PI) / 180;
    this.controller.setMaxSlopeClimbAngle(slope);
    this.controller.setMinSlopeSlideAngle(slope);
    this.controller.enableAutostep(this.step, radius * 0.4, false);
    this.controller.enableSnapToGround(radius);
    this.controller.setSlideEnabled(true);
    this.world.step();
  }

  /**
   * Physics measures from the land's corner, not the world's: in an endless world the land sits
   * 200,000 pixels out, where the engine's numbers lose precision (a hero standing still drifted a
   * fraction of a pixel and QA's exact checks failed).
   */
  private readonly origin: { x: number; y: number };

  /** Where the hero started (scattered scenery keeps clear of it). */
  readonly start: { x: number; y: number };
  /** The hero's capsule radius (world pixels). */
  private readonly radius: number;
  /** The highest step the hero walks up onto (physics units). */
  private readonly step: number;
  /** Solid things' colliders (`StandingBox`), by entity id, with the box they were made for. */
  private readonly boxes = new Map<
    number,
    { box: StandingBox; collider?: RapierModule.Collider }
  >();

  /**
   * Keeps a collider for every solid thing: made for new ones, moved with moved ones, dropped
   * with gone ones. A thing the hero is inside when it appears (spawned on top of the hero) lets
   * it out: it is solid once the hero has stepped clear, like the flat games' rule. Returns true
   * if any collider changed.
   */
  private keepBoxes(boxes: readonly StandingBox[], hero: { x: number; y: number }): boolean {
    const R = rapier!;
    const k = 1 / PIXELS_PER_UNIT;
    let changed = false;
    const seen = new Set<number>();
    for (const box of boxes) {
      seen.add(box.id);
      const had = this.boxes.get(box.id);
      const same =
        had &&
        had.box.x === box.x &&
        had.box.y === box.y &&
        had.box.width === box.width &&
        had.box.depth === box.depth &&
        had.box.tall === box.tall;
      if (same && had.collider) continue;
      if (had?.collider) {
        this.world.removeCollider(had.collider, false);
        changed = true;
      }
      const base = footprintBase(this.ground, this.size, box);
      const inside =
        Math.abs(hero.x - box.x) < box.width / 2 + this.radius &&
        Math.abs(hero.y - box.y) < box.depth / 2 + this.radius &&
        this.heightNow < base + box.tall - this.step / k;
      // Newly met while inside it, or still inside one it let in: not solid yet.
      if (inside && (!had || !had.collider)) {
        this.boxes.set(box.id, { box });
        continue;
      }
      const collider = this.world.createCollider(
        R.ColliderDesc.cuboid(
          (box.width / 2) * k,
          (box.tall / 2) * k,
          (box.depth / 2) * k,
        ).setTranslation(
          (box.x - this.origin.x) * k,
          (base + box.tall / 2) * k,
          (box.y - this.origin.y) * k,
        ),
      );
      this.boxes.set(box.id, { box, collider });
      changed = true;
    }
    for (const [id, had] of this.boxes)
      if (!seen.has(id)) {
        if (had.collider) {
          this.world.removeCollider(had.collider, false);
          changed = true;
        }
        this.boxes.delete(id);
      }
    return changed;
  }

  /** The height the hero stands at over (x, y): the land, or the top of a solid thing there. */
  private floorAt(x: number, y: number): number | null {
    const land = groundHeight(this.ground, this.size, x, y);
    if (land === null) return null;
    let top = land;
    for (const { box, collider } of this.boxes.values()) {
      if (!collider) continue;
      if (Math.abs(x - box.x) > box.width / 2 || Math.abs(y - box.y) > box.depth / 2) continue;
      const base = footprintBase(this.ground, this.size, box);
      top = Math.max(top, base + box.tall);
    }
    return top;
  }
  /** Solid scenery's chunks, by "column,row": the colliders made for each. */
  private readonly sceneryChunks = new Map<string, RapierModule.Collider[]>();

  /**
   * Scattered scenery (`around.scatter`, `endless.scatter`) tall enough to bump into, as round
   * posts in the 3 x 3 chunks around (x, y): the same places the view draws it (scatter.ts).
   */
  private keepSceneryAround(x: number, y: number): void {
    const fields = this.ground.endless?.scatter ?? this.ground.around?.scatter ?? [];
    if (fields.length === 0) return;
    const R = rapier!;
    const k = 1 / PIXELS_PER_UNIT;
    const cx = Math.floor(x / SCENERY_CHUNK);
    const cy = Math.floor(y / SCENERY_CHUNK);
    const wanted = new Set<string>();
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) wanted.add(`${cx + dx},${cy + dy}`);
    for (const [key, colliders] of this.sceneryChunks)
      if (!wanted.has(key)) {
        for (const c of colliders) this.world.removeCollider(c, false);
        this.sceneryChunks.delete(key);
      }
    for (const key of wanted) {
      if (this.sceneryChunks.has(key)) continue;
      const [col, row] = key.split(',').map(Number) as [number, number];
      const within = {
        x: col * SCENERY_CHUNK,
        y: row * SCENERY_CHUNK,
        width: SCENERY_CHUNK,
        height: SCENERY_CHUNK,
      };
      const colliders: RapierModule.Collider[] = [];
      for (const [i, field] of fields.entries())
        for (const site of scatterSites(this.ground, this.size, field, i, this.start, within)) {
          // (Each place's grid point is in exactly one chunk, so no piece is made twice.)
          const post = sceneryPost(field, site);
          if (!post) continue;
          const base = groundHeight(this.ground, this.size, site.x, site.y) ?? 0;
          const half = post.height / 2;
          colliders.push(
            this.world.createCollider(
              R.ColliderDesc.cylinder(half * k, post.radius * k).setTranslation(
                (site.x - this.origin.x) * k,
                (base + half) * k,
                (site.y - this.origin.y) * k,
              ),
            ),
          );
        }
      this.sceneryChunks.set(key, colliders);
    }
  }

  /** Endless ground's chunks with a collider, by "column,row". */
  private readonly chunks = new Map<string, RapierModule.Collider>();

  /**
   * Endless ground (`ground.endless`) as colliders in the 3 x 3 chunks around (x, y): new ones
   * made, far ones dropped. The same moves make the same chunks, so replays match.
   */
  private keepChunksAround(x: number, y: number): void {
    const R = rapier!;
    const k = 1 / PIXELS_PER_UNIT;
    const cx = Math.floor(x / CHUNK);
    const cy = Math.floor(y / CHUNK);
    const wanted = new Set<string>();
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) wanted.add(`${cx + dx},${cy + dy}`);
    for (const [key, collider] of this.chunks)
      if (!wanted.has(key)) {
        this.world.removeCollider(collider, false);
        this.chunks.delete(key);
      }
    for (const key of wanted) {
      if (this.chunks.has(key)) continue;
      const [col, row] = key.split(',').map(Number) as [number, number];
      const n = CHUNK_POINTS;
      const vertices = new Float32Array(n * n * 3);
      for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++) {
          const px = col * CHUNK + (c * CHUNK) / (n - 1);
          const py = row * CHUNK + (r * CHUNK) / (n - 1);
          const i = (r * n + c) * 3;
          vertices[i] = (px - this.origin.x) * k;
          vertices[i + 1] = endlessHeight(this.ground, this.size, px, py) * k;
          vertices[i + 2] = (py - this.origin.y) * k;
        }
      const indices: number[] = [];
      for (let r = 0; r < n - 1; r++)
        for (let c = 0; c < n - 1; c++) {
          const mx = col * CHUNK + ((c + 0.5) * CHUNK) / (n - 1);
          const my = row * CHUNK + ((r + 0.5) * CHUNK) / (n - 1);
          // Outside the scene, or where the land is, no endless ground.
          if (mx < 0 || my < 0 || mx > this.size.width || my > this.size.height) continue;
          if (landHeight(this.ground, this.size, mx, my) !== null) continue;
          const a = r * n + c;
          indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
        }
      if (indices.length === 0) continue;
      this.chunks.set(
        key,
        this.world.createCollider(R.ColliderDesc.trimesh(vertices, new Uint32Array(indices))),
      );
    }
  }

  /** The walker's height above 0 (its feet), world pixels. */
  get height(): number {
    return this.heightNow;
  }

  /**
   * Moves the walker from `from` toward `to` (world pixels, on the floor plane) over the
   * ground and the solid things on it (`solids`: it bumps into their sides, walks onto low ones
   * and stands on their tops); returns where it got to and its height. If something else moved
   * the walker (a script), it is put back on the ground (or a solid thing's top) at `from` first.
   */
  move(
    from: { x: number; y: number },
    to: { x: number; y: number },
    solids: readonly StandingBox[] = [],
  ): { x: number; y: number; z: number } {
    const k = 1 / PIXELS_PER_UNIT;
    // Endless ground keeps up with the hero (before it moves, so it never walks off made ground).
    if (this.ground.endless) this.keepChunksAround(from.x, from.y);
    this.keepSceneryAround(from.x, from.y);
    // New or moved colliders take part in the engine's searches after a step.
    if (this.keepBoxes(solids, from)) this.world.step();
    const at = this.body.translation();
    const o = this.origin;
    // Standing still on the ground stays exactly where it is (the engine's rounding would nudge
    // it a hair, and a game checking "the hero hasn't moved" would see it move).
    const still = to.x === from.x && to.y === from.y;
    const synced =
      Math.abs(at.x - (from.x - o.x) * k) <= 1e-3 && Math.abs(at.z - (from.y - o.y) * k) <= 1e-3;
    if (still && synced && this.grounded) return { x: from.x, y: from.y, z: this.heightNow };
    if (Math.abs(at.x - (from.x - o.x) * k) > 1e-3 || Math.abs(at.z - (from.y - o.y) * k) > 1e-3) {
      const h = this.floorAt(from.x, from.y) ?? this.heightNow;
      this.body.setTranslation(
        { x: (from.x - o.x) * k, y: h * k + this.feet + 0.02, z: (from.y - o.y) * k },
        true,
      );
      this.world.step();
    }
    const here = this.body.translation();
    // Falling pushes into slopes and stops climbing: only fall when not on the ground.
    const fall = this.grounded ? 0 : FALL_SPEED * this.world.timestep * k;
    this.controller.computeColliderMovement(this.collider, {
      x: (to.x - from.x) * k,
      y: -fall,
      z: (to.y - from.y) * k,
    });
    const moved = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();
    let next = { x: here.x + moved.x, y: here.y + moved.y, z: here.z + moved.z };
    // No land there (the island's edge, a pond): stay put on the floor plane.
    if (groundHeight(this.ground, this.size, next.x / k + o.x, next.z / k + o.y) === null)
      next = { x: here.x, y: here.y + Math.min(0, moved.y), z: here.z };
    // Never sink below the land (a step the controller didn't resolve).
    const land = groundHeight(this.ground, this.size, next.x / k + o.x, next.z / k + o.y);
    if (land !== null) next.y = Math.max(next.y, land * k + this.feet);
    this.body.setNextKinematicTranslation(next);
    this.world.step();
    this.heightNow = (next.y - this.feet) / k;
    return { x: next.x / k + o.x, y: next.z / k + o.y, z: this.heightNow };
  }

  /** Frees Rapier's memory for this walker. */
  dispose(): void {
    this.world.free();
  }
}
