/**
 * Static fairness checks (QA layer 4), from the manifest alone, scene by scene:
 *
 * - enough targets: a collect/defeat win needs N copies; are there N, or can more appear?
 * - platformer reachability: can the player jump from where it starts to the goal (and to enough
 *   of the things it must collect), given its jump height and running speed?
 * - auto-runner obstacles: are the obstacles on the runner's path low and narrow enough to jump?
 *
 * The checks are deliberately generous (they ignore ceilings and assume perfect play), so they
 * only flag games that clearly can't be won. Scripts can spawn things, so targets a script may
 * spawn (named in a spawn call, or a computed name) skip the target count check.
 */
import { jumpProfile, World, type EntityState } from '@sparkplay/sdk/headless';
import type { GameManifest } from '@sparkplay/spec';
import type { QaFailure } from '../report.js';

export interface Surface {
  top: number;
  left: number;
  right: number;
}

const fail = (severity: QaFailure['severity'], message: string, area: string): QaFailure => ({
  layer: 'fairness',
  severity,
  message,
  suspectedArea: area,
});

/** The scene as it is when it starts (entities placed, tiles and generators run). */
export function sceneStart(manifest: GameManifest, sceneIndex: number, seed = 1): EntityState[] {
  const single: GameManifest = { ...manifest, scenes: [manifest.scenes[sceneIndex]!], hooks: [] };
  return new World(single, { seed }).getState().entities;
}

const has = (manifest: GameManifest, entity: string, type: string) =>
  manifest.entities[entity]?.behaviors.some((b) => b.type === type) ?? false;

/** Spawners and waves in the scene that can make more of `id` during play. */
function makersOf(manifest: GameManifest, id: string, inScene: readonly EntityState[]): string[] {
  const present = new Set(inScene.map((e) => e.entity));
  return Object.entries(manifest.entities)
    .filter(
      ([name, e]) =>
        present.has(name) &&
        e.behaviors.some((b) => (b.type === 'spawner' || b.type === 'waves') && b.entity === id),
    )
    .map(([name]) => name);
}

/** Walkable tops of solid entities (merged), plus the scene floor. */
export function surfaces(
  manifest: GameManifest,
  entities: readonly EntityState[],
  scene: { width: number; height: number },
): Surface[] {
  const solids = entities.filter((e) => has(manifest, e.entity, 'solid'));
  const box = (e: EntityState) => ({
    left: e.x - e.width / 2,
    right: e.x + e.width / 2,
    top: e.y - e.height / 2,
    bottom: e.y + e.height / 2,
  });
  const tops: Surface[] = [];
  for (const s of solids) {
    const b = box(s);
    // Skip tops covered by another solid (the inside of a block of tiles).
    const covered = solids.some((o) => {
      if (o === s) return false;
      const c = box(o);
      return Math.abs(c.bottom - b.top) < 1 && c.left <= b.left + 1 && c.right >= b.right - 1;
    });
    if (!covered) tops.push({ top: b.top, left: b.left, right: b.right });
  }
  tops.sort((a, b) => a.top - b.top || a.left - b.left);
  const merged: Surface[] = [];
  for (const t of tops) {
    const last = merged[merged.length - 1];
    if (last && Math.abs(last.top - t.top) < 1 && t.left <= last.right + 1)
      last.right = Math.max(last.right, t.right);
    else merged.push({ ...t });
  }
  merged.push({ top: scene.height, left: 0, right: scene.width });
  return merged;
}

export interface Reach {
  /** Highest the player's feet can rise in one go (with a double jump, two jumps). */
  height: number;
  /** How far it can travel sideways while rising and coming back down to the same height. */
  distance: number;
  speed: number;
  gravity: number;
}

export function reachOf(manifest: GameManifest): Reach {
  const jump = jumpProfile(manifest);
  const move = manifest.entities[manifest.player]?.behaviors.find(
    (b) => b.type === 'platformer' || b.type === 'auto-runner',
  );
  const double = move?.type === 'platformer' && move.doubleJump === true ? 2 : 1;
  const gravity = (8 * jump.height) / jump.airtime ** 2;
  return {
    height: jump.height * double,
    distance: jump.speed * jump.airtime * double,
    speed: jump.speed,
    gravity: Number.isFinite(gravity) && gravity > 0 ? gravity : 1500,
  };
}

/** Can the player get from surface a to surface b? */
function canMove(a: Surface, b: Surface, reach: Reach): boolean {
  const gap = Math.max(0, b.left - a.right, a.left - b.right);
  const rise = a.top - b.top;
  if (rise > reach.height * 0.95) return false;
  if (rise >= 0) return gap <= reach.distance;
  // Dropping down gives extra time in the air.
  const fall = Math.sqrt((2 * -rise) / reach.gravity);
  return gap <= reach.distance + reach.speed * fall;
}

/** Surfaces the player can reach from where it starts. */
export function reachableSurfaces(
  all: readonly Surface[],
  start: { x: number; y: number },
  reach: Reach,
): Surface[] {
  // The surface the player starts on: the highest one at or below its feet.
  const below = all
    .filter((s) => s.top >= start.y - 1 && start.x >= s.left - 1 && start.x <= s.right + 1)
    .sort((a, b) => a.top - b.top)[0];
  if (!below) return [];
  const seen = new Set<Surface>([below]);
  const queue = [below];
  while (queue.length > 0) {
    const a = queue.shift()!;
    for (const b of all) {
      if (!seen.has(b) && canMove(a, b, reach)) {
        seen.add(b);
        queue.push(b);
      }
    }
  }
  return [...seen];
}

/** Can the player touch `target` while jumping from one of these surfaces? */
export function touchable(
  target: EntityState,
  from: readonly Surface[],
  reach: Reach,
  playerHeight: number,
): boolean {
  const left = target.x - target.width / 2;
  const right = target.x + target.width / 2;
  const top = target.y - target.height / 2;
  const bottom = target.y + target.height / 2;
  return from.some(
    (s) =>
      right >= s.left - reach.distance / 2 &&
      left <= s.right + reach.distance / 2 &&
      bottom >= s.top - reach.height - playerHeight &&
      top <= s.top + 1,
  );
}

function sceneSize(manifest: GameManifest, index: number) {
  return (
    manifest.scenes[index]!.size ?? {
      width: manifest.display?.width ?? 720,
      height: manifest.display?.height ?? 1280,
    }
  );
}

/** Runs every static fairness check. `scripts` is the source of src/scripts.ts, if any. */
export function staticFairness(manifest: GameManifest, scripts?: string): QaFailure[] {
  const failures: QaFailure[] = [];
  // Scripts may spawn an entity if they name it in a spawn call, or spawn something computed.
  const spawnCalls = [...(scripts ?? '').matchAll(/\bspawn\s*\(\s*([^,)]*)/g)].map((m) =>
    m[1]!.trim(),
  );
  const scriptsSpawn = (id: string) =>
    spawnCalls.some((arg) => !/^(['"`])[^'"`]*\1$/.test(arg) || arg.slice(1, -1) === id);
  const movement = manifest.entities[manifest.player]?.behaviors.find((b) =>
    ['platformer', 'auto-runner', 'flying', 'top-down', 'tap-to-move'].includes(b.type),
  )?.type;
  manifest.scenes.forEach((scene, i) => {
    const where = manifest.scenes.length > 1 ? ` in scene ${i + 1} ("${scene.id}")` : '';
    let entities: EntityState[];
    try {
      entities = sceneStart(manifest, i);
    } catch {
      return; // A scene that can't load is reported by the other layers.
    }
    const win = scene.win ?? manifest.rules.win;
    const player = entities.find((e) => e.entity === manifest.player);

    // Enough targets?
    if ((win.type === 'collect' || win.type === 'defeat') && !scriptsSpawn(win.entity)) {
      const present = entities.filter((e) => e.entity === win.entity).length;
      if (present < win.count && makersOf(manifest, win.entity, entities).length === 0) {
        failures.push(
          fail(
            'blocker',
            `The game can't be won${where}: it needs ${win.count} "${win.entity}" but only ${present} exist and nothing makes more (add a spawner, place more, or lower the count).`,
            'src/manifest.json (rules.win)',
          ),
        );
      }
    }

    if (!player) return;
    const size = sceneSize(manifest, i);
    const reach = reachOf(manifest);

    if (movement === 'platformer') {
      const reachable = reachableSurfaces(
        surfaces(manifest, entities, size),
        {
          x: player.x,
          y: player.y + player.height / 2,
        },
        reach,
      );
      const canTouch = (e: EntityState) => touchable(e, reachable, reach, player.height);
      if (win.type === 'reach-goal') {
        const goals = entities.filter((e) => e.entity === win.entity);
        if (goals.length > 0 && !goals.some(canTouch)) {
          failures.push(
            fail(
              'blocker',
              `The "${win.entity}" can't be reached${where}: no platform the player can get to is within jumping distance of it (jump height ${Math.round(reach.height)} px).`,
              `src/manifest.json (where "${win.entity}" is placed, or the player's jump)`,
            ),
          );
        }
      }
      if (
        win.type === 'collect' &&
        makersOf(manifest, win.entity, entities).length === 0 &&
        !scriptsSpawn(win.entity)
      ) {
        const copies = entities.filter((e) => e.entity === win.entity);
        const ok = copies.filter(canTouch).length;
        if (copies.length >= win.count && ok < win.count) {
          failures.push(
            fail(
              'blocker',
              `Only ${ok} of the ${win.count} "${win.entity}" needed can be reached${where} with the player's jump (height ${Math.round(reach.height)} px).`,
              `src/manifest.json (where "${win.entity}" is placed, or the player's jump)`,
            ),
          );
        }
      }
    }

    if (movement === 'auto-runner') {
      const floor = surfaces(manifest, entities, size);
      const onPath = entities.filter((e) => {
        if (!has(manifest, e.entity, 'hazard')) return false;
        const bottom = e.y + e.height / 2;
        return floor.some(
          (s) =>
            Math.abs(s.top - bottom) < 12 && e.x >= s.left && e.x <= s.right && s.top > player.y,
        );
      });
      const tooTall = onPath.filter((e) => e.height > reach.height * 0.9);
      const tooWide = onPath.filter((e) => e.width + player.width > reach.distance);
      const worst = tooTall[0] ?? tooWide[0];
      if (worst) {
        failures.push(
          fail(
            'blocker',
            tooTall.length > 0
              ? `The runner can't jump over "${worst.entity}"${where}: it is ${Math.round(worst.height)} px tall but the jump only reaches ${Math.round(reach.height)} px.`
              : `The runner can't clear "${worst.entity}"${where}: it is ${Math.round(worst.width)} px wide but a jump only covers ${Math.round(reach.distance)} px.`,
            "src/manifest.json (the runner's jumpStrength / gravity, or the obstacle's size)",
          ),
        );
      }
    }
  });
  return failures;
}
