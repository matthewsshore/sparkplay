/**
 * Draws the world around a flat walk-around game (`surround.ts` has its shape): the land in the
 * floor's own picture, rock where it is steep, water with a pale shore, the path, the waterfall,
 * and the picture's things as instanced models. One mesh of each, so it costs a phone little.
 */
import * as THREE from 'three';
import type { WorldLayout } from '@sparkplay/spec';
import {
  CLOUD_LEVEL,
  edgePoints,
  noise,
  PATH_WIDTH,
  pathX,
  placeThings,
  REACH,
  RINGS,
  surfaceAt,
  surround,
  WATER_LEVEL,
  type SceneShape,
} from './surround.js';
import { UNIT } from './shapes.js';

export interface SurroundLook {
  layout: WorldLayout;
  size: SceneShape;
  /** The scene's name: the same name always gets the same world. */
  name: string;
  /** The land's texture, one repeat every `repeat` world pixels. */
  land: THREE.Texture | null;
  repeat: number;
  /** Shades the land's texture to match the floor's. */
  shade: string;
  /** The ground's own picture (the path, or the clouds under a drop). */
  ground: THREE.Texture | null;
  groundRepeat: number;
  /** The loaded model a slot is drawn with, in a 1 x 1 x 1 box around the origin. */
  model(slot: string): THREE.Object3D | undefined;
}

const WATER = '#2fa9d6';
const ROCK = '#8d8a86';

function repeating(texture: THREE.Texture | null): THREE.Texture | null {
  if (!texture) return null;
  const copy = texture.clone();
  copy.wrapS = THREE.RepeatWrapping;
  copy.wrapT = THREE.RepeatWrapping;
  copy.repeat.set(1, 1);
  copy.anisotropy = 4;
  copy.needsUpdate = true;
  return copy;
}

/** A mesh from world-pixel points (`x, h, y` triples), with its texture repeated every `repeat`. */
function sheet(
  points: readonly number[],
  indices: readonly number[],
  repeat: number,
  material: THREE.Material,
  /** The scene's near edge: the floor's picture starts there, so the two meet with no seam. */
  bottom: number,
  colors?: { values: readonly number[]; size: 3 | 4 },
): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  const uvs: number[] = [];
  for (let i = 0; i < points.length; i += 3)
    uvs.push(points[i]! / repeat, (bottom - points[i + 2]!) / repeat);
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      points.map((v) => v * UNIT),
      3,
    ),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colors)
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute([...colors.values], colors.size),
    );
  geometry.setIndex([...indices]);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** Everything around the play area, and the path across it. */
export function drawSurround(look: SurroundLook): THREE.Group {
  const { layout, size, name } = look;
  const group = new THREE.Group();
  const land = surround(layout, size, name);
  const edge = edgePoints(size);
  const rings = RINGS.length;
  const points: number[] = [];
  for (const e of edge)
    for (const d of RINGS) {
      const p = land.at(e, d);
      points.push(p.x, p.h, p.y);
    }
  const soft: number[] = [];
  const steep: number[] = [];
  const at = (e: number, r: number) => (e % edge.length) * rings + r;
  const height = (i: number) => points[i * 3 + 1]!;
  for (let e = 0; e < edge.length; e++)
    for (let r = 0; r < rings - 1; r++) {
      const quad = [at(e, r), at(e + 1, r), at(e, r + 1), at(e + 1, r + 1)] as const;
      const [a, b, c, d] = quad;
      const across = RINGS[r + 1]! - RINGS[r]!;
      const rise = Math.max(Math.abs(height(c) - height(a)), Math.abs(height(d) - height(b)));
      (rise > across * 0.75 ? steep : soft).push(a, b, c, b, d, c);
    }
  group.add(
    sheet(
      points,
      soft,
      look.repeat,
      new THREE.MeshStandardMaterial({
        color: look.shade,
        roughness: 1,
        side: THREE.DoubleSide,
        ...(look.land && { map: repeating(look.land) }),
      }),
      size.height,
    ),
  );
  if (steep.length) {
    // Rock: every face its own shade, so a cliff reads as stone and not a smooth wall. Each face
    // is split across and down into blocks that stand in and out.
    const rock: number[] = [];
    const shades: number[] = [];
    const base = new THREE.Color(layout.rock ?? ROCK);
    for (let i = 0; i < steep.length; i += 6) {
      const [a, b, c, , d] = steep.slice(i, i + 6) as [number, number, number, number, number];
      const corner = (n: number) =>
        new THREE.Vector3(points[n * 3], points[n * 3 + 1], points[n * 3 + 2]);
      const [A, B, C, D] = [corner(a), corner(b), corner(c), corner(d)];
      const n = 3;
      const inside = new THREE.Vector3(size.width / 2, 0, size.height / 2);
      const spot = (u: number, v: number) => {
        const p = A.clone().lerp(B, u).lerp(C.clone().lerp(D, u), v);
        // The seams stay shut: only points inside the face move.
        if (v > 0 && v < 1) {
          const push = (noise(p.x + p.y * 1.7, p.z - p.y * 1.3, 46, land.seed + 3) - 0.35) * 46;
          const toward = inside.clone().sub(p).setY(0).normalize();
          p.addScaledVector(toward, push);
        }
        return p;
      };
      for (let u = 0; u < n; u++)
        for (let v = 0; v < n; v++) {
          const q = [
            spot(u / n, v / n),
            spot((u + 1) / n, v / n),
            spot(u / n, (v + 1) / n),
            spot((u + 1) / n, (v + 1) / n),
          ];
          for (const t of [
            [0, 1, 2],
            [1, 3, 2],
          ]) {
            const middle = q[t[0]!]!;
            const shade = 0.8 + 0.35 * noise(middle.x + v * 50, middle.z + middle.y, 60, land.seed);
            for (const k of t) {
              rock.push(q[k]!.x, q[k]!.y, q[k]!.z);
              shades.push(base.r * shade, base.g * shade, base.b * shade);
            }
          }
        }
    }
    const mesh = sheet(
      rock,
      rock.filter((_, i) => i % 3 === 0).map((_, i) => i),
      look.repeat,
      new THREE.MeshStandardMaterial({
        roughness: 1,
        side: THREE.DoubleSide,
        vertexColors: true,
        flatShading: true,
      }),
      size.height,
      { values: shades, size: 3 },
    );
    group.add(mesh);
  }
  const has = (kind: WorldLayout['far']) => [layout.far, layout.left, layout.right].includes(kind);
  const plane = (level: number, material: THREE.Material, repeat = 0) => {
    const radius = (Math.max(size.width, size.height) / 2 + REACH * 1.5) * UNIT;
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), material);
    const map = (material as THREE.MeshStandardMaterial).map;
    if (map && repeat) map.repeat.set((radius * 2) / UNIT / repeat, (radius * 2) / UNIT / repeat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((size.width / 2) * UNIT, level * UNIT, (size.height / 2) * UNIT);
    return mesh;
  };
  if (has('water') || has('river')) {
    const color = layout.water ?? WATER;
    group.add(
      plane(WATER_LEVEL, new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0 })),
    );
    // A pale line where the water meets the land.
    const foam: number[] = [];
    const faces: number[] = [];
    const fade: number[] = [];
    edge.forEach((e, i) => {
      const wet = land.share(e, 'water') + land.share(e, 'river');
      // Where the land goes under, on this line out.
      let shore = 0;
      for (let d = 0; d < 400 && surfaceAt(land, e, d).h > WATER_LEVEL; d += 4) shore = d;
      for (const [k, out] of [-6, 12, 46].entries()) {
        const p = land.at(e, Math.max(0, shore + out));
        foam.push(p.x, WATER_LEVEL + 1.5, p.y);
        fade.push(1, 1, 1, wet > 0.6 && shore < 390 ? [0.75, 0.6, 0][k]! : 0);
      }
      const next = (i + 1) % edge.length;
      for (const k of [0, 1])
        faces.push(
          i * 3 + k,
          next * 3 + k,
          i * 3 + k + 1,
          next * 3 + k,
          next * 3 + k + 1,
          i * 3 + k + 1,
        );
    });
    group.add(
      sheet(
        foam,
        faces,
        look.repeat,
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
        size.height,
        { values: fade, size: 4 },
      ),
    );
  }
  if (has('drop'))
    group.add(
      plane(
        CLOUD_LEVEL,
        new THREE.MeshBasicMaterial({
          color: '#ffffff',
          ...(look.ground && { map: repeating(look.ground) }),
        }),
        look.groundRepeat * 4,
      ),
    );
  if (layout.path) group.add(path(look, layout.path));
  if (layout.waterfall) {
    const fall = waterfall(look, layout.waterfall);
    if (fall) group.add(fall);
  }
  things(look, group);
  return group;
}

/** The path: from behind the hero's side to the far land, its edges fading into the grass. */
function path(look: SurroundLook, kind: string): THREE.Mesh {
  const { layout, size, name } = look;
  const land = surround(layout, size, name);
  const far = edgePoints(size).filter((e) => e.outX === 0 && e.outY < 0);
  const near = edgePoints(size).filter((e) => e.outX === 0 && e.outY > 0);
  const nearest = (x: number, side: typeof far) =>
    side.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
  const across = [-1, -0.72, 0, 0.72, 1];
  const points: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const picture = kind === 'ground' ? look.ground : null;
  const tint = new THREE.Color(kind === 'ground' ? '#ffffff' : kind);
  const step = 40;
  // It starts behind the hero, out of view, and ends at the landmark (or at a drop's edge).
  const behind = 800;
  const beyond = layout.far === 'drop' ? 20 : layout.far === 'water' ? 0 : 520;
  const rows = Math.floor((size.height + behind + beyond) / step);
  for (let r = 0; r <= rows; r++) {
    const y = size.height + behind - r * step;
    const middle = pathX(size, y);
    const wobble = 1 + 0.3 * (noise(0, y, 130, land.seed) - 0.5);
    across.forEach((u, k) => {
      const x = middle + (u * PATH_WIDTH * wobble) / 2;
      const out = y < 0 ? -y : y - size.height;
      const h = out > 0 ? Math.max(0, surfaceAt(land, nearest(x, y < 0 ? far : near), out).h) : 0;
      points.push(x, h + 0.8 + (out > 0 ? 5 : 0), y);
      colors.push(tint.r, tint.g, tint.b, k === 0 || k === across.length - 1 ? 0 : 1);
      if (r < rows && k < across.length - 1) {
        const i = r * across.length + k;
        indices.push(i, i + 1, i + across.length, i + 1, i + across.length + 1, i + across.length);
      }
    });
  }
  return sheet(
    points,
    indices,
    look.groundRepeat,
    new THREE.MeshStandardMaterial({
      roughness: 1,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      ...(picture && { map: repeating(picture) }),
    }),
    size.height,
    { values: colors, size: 4 },
  );
}

/** Falling water down the cliffs on one side, in view from the hero's start. */
function waterfall(look: SurroundLook, side: 'far' | 'left' | 'right'): THREE.Mesh | undefined {
  const { layout, size, name } = look;
  const land = surround(layout, size, name);
  const edge = edgePoints(size);
  // On the far side, to one side of the path; on the others, toward the far end.
  const spots = edge.filter((e) =>
    side === 'far'
      ? e.outX === 0 && e.outY < 0
      : (side === 'left' ? -e.outX : e.outX) > 0.99 && e.y < size.height * 0.5,
  );
  const goal =
    side === 'far'
      ? { x: size.width * (pathX(size, -400) > size.width / 2 ? 0.08 : 0.92), y: 0 }
      : { x: 0, y: size.height * 0.12 };
  const off = (e: { x: number; y: number }) =>
    side === 'far' ? Math.abs(e.x - goal.x) : Math.abs(e.y - goal.y);
  const spot = spots.length ? spots.reduce((a, b) => (off(b) < off(a) ? b : a)) : undefined;
  if (!spot) return undefined;
  const outs = RINGS.filter((d) => d >= 110 && d <= 940 && surfaceAt(land, spot, d).h >= 0);
  const half = 46;
  const points: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const foam = new THREE.Color('#c4dfea');
  const water = new THREE.Color(layout.water ?? WATER).lerp(foam, 0.35);
  const across = [-1, -0.45, 0, 0.45, 1];
  outs.forEach((d, r) => {
    const p = surfaceAt(land, spot, d);
    // Drawn a little toward the play area, in front of the rock.
    const x = p.x - spot.outX * 30;
    const y = p.y - spot.outY * 30;
    across.forEach((u, k) => {
      points.push(
        x + spot.outY * u * half,
        Math.max(WATER_LEVEL, p.h) + 8,
        y - spot.outX * u * half,
      );
      const c = k % 2 ? foam : water;
      colors.push(c.r, c.g, c.b);
      if (r < outs.length - 1 && k < across.length - 1) {
        const i = r * across.length + k;
        indices.push(i, i + 1, i + across.length, i + 1, i + across.length + 1, i + across.length);
      }
    });
  });
  return sheet(
    points,
    indices,
    look.repeat,
    new THREE.MeshStandardMaterial({ roughness: 0.3, vertexColors: true, side: THREE.DoubleSide }),
    size.height,
    { values: colors, size: 3 },
  );
}

/** The picture's things: each kind's model, copied to its places, standing on the land. */
function things(look: SurroundLook, into: THREE.Group): void {
  const drawn = new Map<string, ReturnType<typeof placeThings>>();
  const layout = { ...look.layout, things: look.layout.things.filter((t) => look.model(t.slot)) };
  for (const p of placeThings(layout, look.size, look.name))
    drawn.set(p.slot, [...(drawn.get(p.slot) ?? []), p]);
  for (const [slot, places] of drawn) {
    const root = look.model(slot)!;
    const color = layout.things.find((t) => t.slot === slot)?.color;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const tall = Math.max(1e-6, box.max.y - box.min.y);
    root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const material = color
        ? new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true })
        : mesh.material;
      const instanced = new THREE.InstancedMesh(mesh.geometry, material, places.length);
      places.forEach((p, i) => {
        // As tall as asked, but a long low thing (a log) no longer than twice that.
        const wide = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
        const scale = (p.height * UNIT) / Math.max(tall, wide / 2);
        instanced.setMatrixAt(
          i,
          new THREE.Matrix4()
            // Sunk a little, so nothing floats on a slope.
            .makeTranslation(p.x * UNIT, (p.h - p.height * 0.04) * UNIT, p.y * UNIT)
            .multiply(new THREE.Matrix4().makeRotationY(p.turn))
            .multiply(new THREE.Matrix4().makeScale(scale, scale, scale))
            .multiply(new THREE.Matrix4().makeTranslation(0, -box.min.y, 0))
            .multiply(mesh.matrixWorld),
        );
      });
      instanced.computeBoundingSphere();
      instanced.receiveShadow = true;
      instanced.castShadow = true;
      into.add(instanced);
    });
  }
}
