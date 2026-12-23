/**
 * Which way a moving model is turned (3D games). Most turn all the way toward where they're
 * heading. A flat one (a slice of toast, a gingerbread man) seen edge-on is a thin strip, so it
 * only turns part of the way: its broad side always shows. Drawing only.
 */
import * as THREE from 'three';

/** A model with less than this share of its front showing from the side is flat. */
export const FLAT_SHARE = 0.5;
/** The furthest a flat model turns from facing the camera (or from facing away). */
export const FLAT_TURN = (50 * Math.PI) / 180;
/** The furthest a flat model turns side-on, where the others turn `SIDE_TURN`. */
const FLAT_SIDE_TURN = (35 * Math.PI) / 180;
const SIDE_TURN = Math.PI / 3;
/** Slower than this it keeps facing the way it was (world pixels per second). */
const TURNS_AT = 20;

/**
 * How much of a model shows from the side, as a share of what shows from the front: about 1 for a
 * ball or a person, 0.2 for a slice of toast. Measured on its surfaces, not its box: big shoes on
 * a slice of toast make its box deep, and it's still a strip from the side.
 */
export function sideShare(model: THREE.Object3D): number {
  model.updateMatrixWorld(true);
  let front = 0;
  let side = 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  model.traverse((child) => {
    const mesh = child as THREE.Mesh;
    const position = mesh.isMesh ? mesh.geometry.getAttribute('position') : undefined;
    if (!position) return;
    const index = mesh.geometry.getIndex();
    const count = index?.count ?? position.count;
    const at = (v: THREE.Vector3, i: number) =>
      v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    for (let i = 0; i + 2 < count; i += 3) {
      at(a, i);
      at(b, i + 1).sub(a);
      at(c, i + 2).sub(a);
      b.cross(c);
      side += Math.abs(b.x);
      front += Math.abs(b.z);
    }
  });
  return front > 0 ? side / front : 1;
}

/**
 * The turn (radians about the up axis, 0 facing the camera) a model heads for, from its speed;
 * `now` when it's too slow to say. `ground` is a walk-around game's floor.
 */
export function facingTurn(
  velocity: { vx: number; vy: number },
  now: number,
  options: { ground: boolean; flat: boolean },
): number {
  const { vx, vy } = velocity;
  if (!options.ground) {
    const most = options.flat ? FLAT_SIDE_TURN : SIDE_TURN;
    return vx > TURNS_AT ? most : vx < -TURNS_AT ? -most : now;
  }
  if (Math.hypot(vx, vy) <= TURNS_AT) return now;
  const heading = Math.atan2(vx, vy);
  if (!options.flat) return heading;
  // Going sideways, or nearly, a flat one shows its front (its face); going away, its back.
  const away = Math.abs(heading) > Math.PI * 0.65;
  const turned = away ? Math.PI - Math.abs(heading) : Math.abs(heading);
  const kept = Math.min(turned, FLAT_TURN);
  return Math.sign(heading) * (away ? Math.PI - kept : kept);
}
