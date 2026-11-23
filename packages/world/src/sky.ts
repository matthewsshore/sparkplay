/**
 * What's overhead and underfoot in a land. The sky is a big dome with a soft gradient and its own
 * life: drifting clouds, a sunset glow, stars and a moon, the sea's surface with light rays and
 * rising bubbles, pastel candy clouds, or falling snow. The ground is painted once per land:
 * soft patches, and worn paths from the middle to every area, portal and the home, as in Tyler's
 * game. All drawn in code, nothing to download.
 */
import * as THREE from 'three';
import type { WorldSky } from '@sparkplay/spec';
import { LAND_RADIUS, rng, seedOf, type LandLayout, type Spot } from './layout.js';

export interface SkyLook {
  top: string;
  horizon: string;
  /** Fog color and how near it starts (under the sea it's close). */
  fog: string;
  fogNear: number;
  fogFar: number;
}

export const SKY_LOOKS: Readonly<Record<WorldSky, SkyLook>> = {
  day: { top: '#5fb4ff', horizon: '#d9f1ff', fog: '#cdeaff', fogNear: 60, fogFar: 140 },
  sunset: { top: '#7f8fe0', horizon: '#ffc9a1', fog: '#ffd9bd', fogNear: 55, fogFar: 135 },
  night: { top: '#0e1440', horizon: '#3a4a8c', fog: '#2a3570', fogNear: 45, fogFar: 120 },
  space: { top: '#05030f', horizon: '#2b1a55', fog: '#1d1440', fogNear: 60, fogFar: 150 },
  underwater: { top: '#a8eeff', horizon: '#3aa3cf', fog: '#4bb0d6', fogNear: 20, fogFar: 90 },
  candy: { top: '#c9a7ff', horizon: '#ffd6ec', fog: '#ffe0f0', fogNear: 55, fogFar: 135 },
  snow: { top: '#9db8d9', horizon: '#eef4fb', fog: '#e6eef8', fogNear: 35, fogFar: 110 },
};

const DOME = 180;

/** A dome with a top-to-horizon gradient (fog-free: it is the far away). */
function dome(look: SkyLook): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(DOME, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(look.top) },
        horizon: { value: new THREE.Color(look.horizon) },
      },
      vertexShader:
        'varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'uniform vec3 top; uniform vec3 horizon; varying float h; void main() { gl_FragColor = vec4(mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.6)), 1.0); }',
    }),
  );
}

/** A soft round blob texture (for clouds, glows and bubbles). */
function blob(inner: string, outer: string, ring = false): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, ring ? 40 : 0, 64, 64, 64);
    g.addColorStop(0, inner);
    if (ring) g.addColorStop(0.7, 'rgba(255,255,255,0.15)');
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(canvas);
}

function sprite(map: THREE.Texture, opacity: number, additive = false): THREE.Sprite {
  return new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      transparent: true,
      opacity,
      depthWrite: false,
      fog: false,
      ...(additive && { blending: THREE.AdditiveBlending }),
    }),
  );
}

/** Puffy clouds: a few blobs each, scattered round the sky, drifting slowly. */
function clouds(color: string, count: number, random: () => number): THREE.Object3D[] {
  const tex = blob(color, 'rgba(255,255,255,0)');
  return Array.from({ length: count }, (_, i) => {
    const cloud = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const s = sprite(tex, 0.95);
      s.scale.set(18 + random() * 14, 9 + random() * 6, 1);
      s.position.set((k - 2) * 7 + random() * 4, random() * 3, random() * 3);
      cloud.add(s);
    }
    const angle = (i / count) * Math.PI * 2 + random() * 0.4;
    const r = 110 + random() * 30;
    cloud.position.set(Math.cos(angle) * r, 38 + random() * 30, Math.sin(angle) * r);
    cloud.userData.drift = 0.004 + random() * 0.004;
    return cloud;
  });
}

function stars(count: number, random: () => number): THREE.Points {
  const positions: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = random() * Math.PI * 2;
    const y = 0.12 + random() * 0.88;
    const r = Math.sqrt(1 - y * y);
    positions.push(Math.cos(t) * r * 170, y * 170, Math.sin(t) * r * 170);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, fog: false }),
  );
}

/** Things drifting through the air near you: bubbles rising, snow falling. */
function particles(kind: 'bubbles' | 'snow', random: () => number): THREE.Points {
  const count = kind === 'snow' ? 900 : 260;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (random() - 0.5) * 80;
    positions[i * 3 + 1] = random() * 30;
    positions[i * 3 + 2] = (random() - 0.5) * 80;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      map:
        kind === 'snow'
          ? blob('#ffffff', 'rgba(255,255,255,0)')
          : blob('rgba(255,255,255,0)', 'rgba(255,255,255,0)', true),
      color: '#ffffff',
      size: kind === 'snow' ? 0.35 : 0.5,
      transparent: true,
      opacity: kind === 'snow' ? 0.9 : 0.7,
      depthWrite: false,
    }),
  );
  points.userData.kind = kind;
  return points;
}

/** Long soft beams from the surface, swaying (under the sea). */
function lightRays(random: () => number): THREE.Object3D[] {
  const tex = blob('rgba(255,255,240,0.45)', 'rgba(255,255,240,0)');
  return Array.from({ length: 10 }, () => {
    const ray = new THREE.Mesh(
      new THREE.PlaneGeometry(5, 60),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    ray.position.set((random() - 0.5) * 70, 26, (random() - 0.5) * 70);
    ray.rotation.z = 0.25 + random() * 0.15;
    ray.rotation.y = random() * Math.PI;
    ray.userData.sway = random() * 6;
    return ray;
  });
}

export interface Sky {
  group: THREE.Group;
  look: SkyLook;
  /** Moves clouds, bubbles and snow; `center` is where you are (the air near you moves). */
  update(dt: number, time: number, center: THREE.Vector3): void;
}

export function makeSky(kind: WorldSky, seed: string): Sky {
  const look = SKY_LOOKS[kind];
  const random = rng(seedOf(`sky/${seed}`));
  const group = new THREE.Group();
  group.add(dome(look));
  const drifting: THREE.Object3D[] = [];
  let air: THREE.Points | undefined;
  const rays: THREE.Object3D[] = [];
  if (kind === 'day' || kind === 'sunset' || kind === 'candy' || kind === 'snow') {
    const color = kind === 'candy' ? '#ffe9f6' : kind === 'sunset' ? '#ffe2cc' : '#ffffff';
    drifting.push(...clouds(color, kind === 'snow' ? 14 : 10, random));
  }
  if (kind === 'sunset' || kind === 'night' || kind === 'space') {
    const glow = sprite(
      blob(
        kind === 'sunset' ? 'rgba(255,214,150,1)' : 'rgba(240,240,255,1)',
        'rgba(255,255,255,0)',
      ),
      1,
      true,
    );
    glow.scale.setScalar(kind === 'sunset' ? 70 : 22);
    glow.position.set(-90, kind === 'sunset' ? 18 : 70, -110);
    group.add(glow);
  }
  if (kind === 'night' || kind === 'space') group.add(stars(kind === 'space' ? 1400 : 700, random));
  if (kind === 'space') {
    for (const [color, size, x, y, z] of [
      ['#ff9e7a', 18, 100, 60, -90],
      ['#8fd3ff', 9, -120, 45, 40],
    ] as const) {
      const planet = new THREE.Mesh(
        new THREE.SphereGeometry(size, 32, 16),
        new THREE.MeshBasicMaterial({ color, fog: false }),
      );
      planet.position.set(x, y, z);
      group.add(planet);
    }
  }
  if (kind === 'underwater') {
    // The sea's surface is the bright top of the dome; light comes down in rays.
    rays.push(...lightRays(random));
    air = particles('bubbles', random);
  }
  if (kind === 'snow') air = particles('snow', random);
  group.add(...drifting, ...rays);
  if (air) group.add(air);

  return {
    group,
    look,
    update(dt, time, center) {
      for (const c of drifting) {
        const a =
          Math.atan2(c.position.z, c.position.x) + (c.userData as { drift: number }).drift * dt;
        const r = Math.hypot(c.position.x, c.position.z);
        c.position.x = Math.cos(a) * r;
        c.position.z = Math.sin(a) * r;
      }
      for (const r of rays)
        (r as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity =
          0.25 + 0.12 * Math.sin(time * 0.6 + (r.userData as { sway: number }).sway);
      if (air) {
        air.position.set(center.x, 0, center.z);
        const pos = air.geometry.getAttribute('position') as THREE.BufferAttribute;
        const up = (air.userData as { kind: string }).kind === 'bubbles';
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) + (up ? 1.6 : -1.4) * dt;
          if (y > 30) y = 0;
          if (y < 0) y = 30;
          pos.setY(i, y);
          pos.setX(i, pos.getX(i) + Math.sin(time + i) * 0.3 * dt);
        }
        pos.needsUpdate = true;
      }
    },
  };
}

/**
 * The land's ground, painted: its color, soft lighter and darker patches, and worn paths from
 * the middle to every area, portal and the home.
 */
export function groundTexture(layout: LandLayout, color: string, size: number): THREE.Texture {
  const px = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (!ctx) return tex;
  const toPx = (s: Spot) => [(s.x / size + 0.5) * px, (s.z / size + 0.5) * px] as const;
  const base = new THREE.Color(color);
  const shade = (dl: number, ds = 0) => `#${base.clone().offsetHSL(0, ds, dl).getHexString()}`;
  ctx.fillStyle = shade(0);
  ctx.fillRect(0, 0, px, px);
  const random = rng(seedOf(`ground/${layout.land.id}`));
  // Soft patches.
  for (let i = 0; i < 160; i++) {
    const x = random() * px;
    const y = random() * px;
    const r = 10 + random() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, shade(random() < 0.5 ? -0.05 : 0.05, random() < 0.5 ? -0.05 : 0.05));
    g.addColorStop(1, `${shade(0)}00`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Worn paths: wide soft strokes, wobbling a little, lighter and less colourful.
  const path = shade(0.1, -0.2);
  const center = toPx({ x: 0, z: 0 });
  const ends = [
    ...layout.areas.slice(1).map((a) => a.center),
    ...layout.portals,
    ...(layout.home ? [layout.home.door] : []),
  ];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, alpha] of [
    [36, 0.35],
    [24, 0.8],
  ] as const) {
    ctx.strokeStyle = path;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width * (px / 1024);
    for (const end of ends) {
      const [ex, ey] = toPx(end);
      ctx.beginPath();
      ctx.moveTo(center[0], center[1]);
      const steps = 8;
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const wobble = k < steps ? (random() - 0.5) * 18 : 0;
        ctx.lineTo(
          center[0] + (ex - center[0]) * t + wobble,
          center[1] + (ey - center[1]) * t + wobble,
        );
      }
      ctx.stroke();
    }
    // A clearing round every area.
    for (const a of layout.areas) {
      const [ax, ay] = toPx(a.center);
      ctx.beginPath();
      ctx.arc(ax, ay, (width / 24) * (5.6 / size) * px, 0, Math.PI * 2);
      ctx.fillStyle = path;
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Past the edge, the ground fades into the fog's color (no hard rim).
  const edge = ctx.createRadialGradient(
    px / 2,
    px / 2,
    ((LAND_RADIUS + 4) / size) * px,
    px / 2,
    px / 2,
    px / 2,
  );
  edge.addColorStop(0, `${shade(0)}00`);
  edge.addColorStop(1, shade(-0.04));
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, px, px);
  return tex;
}
