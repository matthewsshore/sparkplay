/**
 * Draws the world as a 3D scene with Three.js: the 3D counterpart of `phaser/runtime-scene.ts`.
 * The world (rules, physics, camera) is the same one 2D games use; this only draws it.
 *
 * - The game plays on a flat plane facing the camera: world x is 3D x, world y is 3D -y.
 * - The camera looks at the world camera's view from slightly above, so the play area matches
 *   what a 2D game would show, with depth and light.
 * - Slots with a `.glb` model in the asset pack draw that model; every other slot draws its
 *   placeholder shape as a solid. Sneak peeks always use pencil-sketch shapes.
 * - The HUD and on-screen buttons are a 2D canvas on top (`canvas-hud.ts`).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { resolveLook } from './world-look.js';
import {
  glowComposer,
  lightWithLook,
  makeGlow,
  paintedGrass,
  sunOffset,
  useLookToneMapping,
} from './world-look-apply.js';
import type { ResolvedSlot } from '../assets/asset-pack.js';
import { isImageSlot, lighten, placeholderFor } from '../assets/placeholders.js';
import { hudModel } from '../hud/hud-model.js';
import type { ScreenButton } from '../input/buttons.js';
import type { GameSession } from '../session.js';
import type { DrawnAnimation, DrawnBox } from '../test-api/test-api.js';
import { MOVEMENT_BEHAVIORS } from '@sparkplay/spec';
import { drawHud, type HudContext } from './canvas-hud.js';
import { clipFor } from './animation.js';
import { facingTurn, FLAT_SHARE, sideShare } from './facing.js';
import { motionPose } from './motion.js';
import { Sounds } from './sound.js';
import { groundFillColor } from '../ground-fill.js';
import {
  drawFloor,
  FLOOR_TILE_PX,
  floorStyle,
  shade,
  wallColor,
  type FloorStyle,
} from './floor.js';
import { naturalColors } from './kit-colors.js';
import { depthFor, shapeGeometry, UNIT } from './shapes.js';
import { THEMES, isThemeId, layoutRoom, themePieces, type Placement } from './themes.js';
import { BACKDROPS, backdropRefs, layoutBackdrop } from './backdrops.js';
import { mixColor, moodLook } from './moods.js';
import { REACH as SURROUND_REACH } from './surround.js';
import { drawSurround } from './surround-draw.js';
import {
  canFrame,
  contentTop,
  frame as frameView,
  framedPointer,
  frameScale,
  type Framing,
} from './framing.js';
import { GAME_BACKDROPS, type GameBackdrop } from '@sparkplay/spec';
import {
  backgroundPictures,
  bottomColor,
  paintingRepeat,
  panoramaRepeats,
  picturesToLoad,
  topColor,
} from './pictures.js';
import {
  aroundPoint,
  endlessHeight,
  footprintBase,
  footprintTop,
  gridPoint,
  groundFit,
  groundHeight,
  landArea,
  landHeight,
  regionAt,
  type SceneSize,
} from '../runtime/ground-shape.js';
import { scatterSites } from '../runtime/scatter.js';
import { flatModelHeight, flatPatch, standingHeight } from '../runtime/drawn-size.js';
export { scatterPlaces } from '../runtime/scatter.js';
import type { Ground, Motion } from '@sparkplay/spec';

export interface ThreeViewOptions {
  parent: HTMLElement;
  width: number;
  height: number;
  backgroundColor: string;
  session: GameSession;
  /** Called every animation frame with the real frame time (runs input and the fixed-step loop). */
  onFrame: (deltaMs: number) => void;
  slots: readonly ResolvedSlot[];
  buttons: readonly ScreenButton[];
  /** Sneak-peek look: pencil outlines on graph paper, no models. */
  sketch: boolean;
  /** Keep the last frame readable, for test-build screenshots. */
  preserveDrawingBuffer: boolean;
}

export interface ThreeView {
  /** The canvas on top, which receives pointer input. */
  readonly inputCanvas: HTMLCanvasElement;
  /**
   * The current frame (3D scene and HUD) as a PNG data URL. `full`: drawn the way a device with
   * a GPU draws it (full resolution, shadows, glow, reflections), even without one.
   */
  capture(options?: { full?: boolean }): string;
  /**
   * A pointer on the screen as the world should read it: side-on games framed closer (see
   * `framing.ts`) map it back, so a finger points where it touches. Others pass it through.
   */
  mapPointer(p: { x: number; y: number }): { x: number; y: number };
  /** The animation each drawn model is playing (models with animations only), for QA. */
  animations(): DrawnAnimation[];
  /** Where each thing is in the last frame drawn (screen pixels), for QA. */
  onScreen(): DrawnBox[];
  destroy(): void;
}

/** Vertical field of view. Narrow, so the side-on view stays close to the 2D layout. */
const FOV = 40;
/** How much the camera looks down at the play area (share of the screen height). */
const TILT = 0.12;
/**
 * Walk-around (top-down and tap-to-move) games are seen from behind the player: a camera low
 * and close behind the hero, following it and looking ahead across the floor, like most 3D
 * games. Up still moves away from the camera, so the controls and rules don't change. (Kids
 * didn't ask for "top-down", and a view from high above made the level look like a box.)
 */
const CHASE_ANGLE = THREE.MathUtils.degToRad(38);
/**
 * In a world shaped after its picture (`display.look.layout`) the camera sits lower and looks
 * further ahead, as the pictures are drawn: the far land and the sky are in view, not only floor.
 */
const PICTURE_ANGLE = THREE.MathUtils.degToRad(25);
const PICTURE_LOOK_AHEAD = 0.75;
/** A floor in a pale picture (snow, sand) takes less light, so it doesn't glow white. */
const PICTURE_FLOOR = '#e2e2e2';
/** Where its haze starts and is full (camera distances): the far land is part of the picture. */
const PICTURE_HAZE = { near: 1.8, far: 7 } as const;
/** How far up a sky panorama its horizon is (the prompt keeps the lower third haze). */
const SKY_HORIZON = 0.38;
/** How far behind the hero the camera sits, as a share of the stage camera's distance. */
const CHASE_DISTANCE = 0.78;
/** How far ahead of the hero the camera looks, as a share of the screen height. */
const CHASE_LOOK_AHEAD = 0.3;
/** With `display.camera: "above"`: how steeply the board is seen (radians from the floor). */
const ABOVE_ANGLE = THREE.MathUtils.degToRad(64);
/** The sky beyond a walk-around game's walls, by floor style. */
const SKY_BY_FLOOR: Partial<Record<FloorStyle, string>> = {
  metal: '#0b1030',
  grass: '#9fd3ff',
  stone: '#a9bccf',
  sand: '#bfe6ff',
  ice: '#d6eaff',
  water: '#8fc9ff',
  wood: '#2a2236',
};

interface Drawn {
  object: THREE.Object3D;
  slot: string;
  /** True while a placeholder stands in for a model that is still loading. */
  waitingForModel: boolean;
  /** Animated models (e.g. characters): their mixer, clips by name, and the one playing. */
  mixer?: THREE.AnimationMixer;
  clips?: Map<string, THREE.AnimationClip>;
  playing?: string;
  /** A rigged person (tall and thin), drawn with its own proportions. */
  person?: boolean;
  /**
   * Any rigged model (people and creatures, such as generated characters): drawn in its own
   * proportions, never stretched to its box, so a long dragon or a tall owl keeps its shape.
   */
  rigged?: boolean;
  /**
   * A model with no animations that moves in code (its slot's `motion`): posed around `feet`, in
   * its own proportions like a rigged one.
   */
  moves?: { motion: Motion; feet: THREE.Object3D };
  /**
   * Collectibles: the drawing inside `object` (which spins if it's a model) and the soft glow
   * behind it. They bob gently, so kids spot what to collect. Drawing only: collisions keep the
   * box, and the game's state never sees it.
   */
  shine?: { inner: THREE.Object3D; glow: THREE.Sprite; spins: boolean };
}

/** How high collectibles bob, as a share of their height, and how fast (radians per second). */
export const SHINE_BOB = 0.08;
const SHINE_BOB_SPEED = 2.4;
/** How fast collectible models spin (radians per second). */
const SHINE_SPIN = 1.4;
/**
 * How far a collectible is lifted at a moment of drawing (world pixels): a gentle bob of up to
 * SHINE_BOB of its height, each one in its own phase so a row doesn't move in lockstep.
 */
export function shineBob(drawSeconds: number, id: number, height: number): number {
  return Math.sin(drawSeconds * SHINE_BOB_SPEED + id * 1.3) * height * SHINE_BOB;
}

/** The glow behind a collectible, as a multiple of its size. */
const SHINE_GLOW = 1.9;

/** Pixel art draws this share of the screen's pixels (then scales them up, sharp). */
const PIXEL_RATIO = 0.3;
/** Outline width, as a share of the screen's height. */
export const OUTLINE_WIDTH = 0.006;

/**
 * An outline material: drawn on the back faces, pushed out along the normals by a fixed share of
 * the screen (so thin and thick things get the same line), in a flat color.
 */
export function makeOutlineMaterial(color: string): THREE.Material {
  const material = new THREE.MeshLambertMaterial({
    color: '#000000',
    emissive: color,
    side: THREE.BackSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.outlineWidth = { value: OUTLINE_WIDTH };
    shader.vertexShader = `uniform float outlineWidth;\n${shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 outlineDir = projectionMatrix * vec4(normalize(normalMatrix * objectNormal), 0.0);
      gl_Position.xy += normalize(outlineDir.xy + 1e-6) * outlineWidth * gl_Position.w;`,
    )}`;
  };
  return material;
}

/** Adds an outline to every mesh in a drawing (skinned ones follow their skeleton). */
export function addOutline(root: THREE.Object3D, material: THREE.Material): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && !(mesh.userData as { outline?: boolean }).outline) meshes.push(mesh);
  });
  for (const mesh of meshes) {
    const skinned = mesh as THREE.SkinnedMesh;
    let outline: THREE.Mesh;
    if (skinned.isSkinnedMesh) {
      const copy = new THREE.SkinnedMesh(skinned.geometry, material);
      copy.bind(skinned.skeleton, skinned.bindMatrix);
      copy.position.copy(skinned.position);
      copy.quaternion.copy(skinned.quaternion);
      copy.scale.copy(skinned.scale);
      skinned.parent?.add(copy);
      outline = copy;
    } else {
      outline = new THREE.Mesh(mesh.geometry, material);
      mesh.add(outline);
    }
    outline.userData = { outline: true };
    outline.castShadow = false;
    outline.receiveShadow = false;
  }
}

/** A soft round glow (a radial gradient), shared by every collectible. */
function glowTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 244, 190, 1)');
  g.addColorStop(0.4, 'rgba(255, 226, 120, 0.55)');
  g.addColorStop(1, 'rgba(255, 210, 90, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface LoadedModel {
  /** A rigged person (tall and thin). */
  person: boolean;
  root: THREE.Object3D;
  /** The root's own size (it fits the unit box by its width or height). */
  size: THREE.Vector3;
  /** Thin from the side (a slice of toast): never turned edge-on (`facingTurn`). */
  flat: boolean;
  clips: THREE.AnimationClip[];
  skinned: boolean;
}

/**
 * How each region of endless ground tints its floor picture: the picture as drawn, a little
 * warmer and lighter, a little cooler and darker (so crossing the world, the ground changes).
 */
const REGION_TINTS: readonly (readonly [number, number, number])[] = [
  [1, 1, 1],
  [1.06, 1.02, 0.9],
  [0.88, 0.93, 0.98],
];

/** Endless ground is drawn in chunks this many world pixels across... */
const ENDLESS_CHUNK = 1600;
/** ...with this many points along each side... */
const ENDLESS_POINTS = 17;
/** ...this many chunks out from the hero's (a 7 x 7 square)... */
const ENDLESS_REACH = 3;
/** ...so the world can be seen about this far across (the sky ring's size). */
const ENDLESS_VIEW = ENDLESS_CHUNK * (ENDLESS_REACH * 2 + 1);

/** Scattered scenery is drawn in batches of this many world pixels square. */
const SCATTER_AREA = 2400;

/** True when the browser draws without a GPU (SwiftShader, llvmpipe: headless browsers, VMs). */
export function softwareRendering(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(
      info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    );
    return /swiftshader|llvmpipe|software|softpipe/i.test(name);
  } catch {
    return false;
  }
}

export function createThreeView(options: ThreeViewOptions): ThreeView {
  const { width, height, session } = options;
  const manifest = session.world.manifest;
  // Top-down games lie flat like a board seen from above at an angle; the others stand up
  // like a stage seen from the front.
  const playerMovement = manifest.entities[manifest.player]?.behaviors.find((b) =>
    (MOVEMENT_BEHAVIORS as readonly string[]).includes(b.type),
  )?.type;
  const ground = playerMovement === 'top-down' || playerMovement === 'tap-to-move';
  /** A walk-around game seen from above like a board, not from behind the hero. */
  const above = ground && manifest.display?.camera === 'above';

  /** The picture's land around the play area (flat walk-around games; a land model is its own). */
  const layout = ground && !options.sketch ? manifest.display?.look?.layout : undefined;
  const layoutNow = () =>
    layout && !session.world.scene.ground && !themeReady && pictures.size > 0 ? layout : undefined;

  const container = document.createElement('div');
  container.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;';

  // The mood: one look for everything in the game (see moods.ts). Sketches keep their own.
  const look = moodLook(options.sketch ? undefined : manifest.display?.mood);
  const tinted = (color: string) =>
    film
      ? mixColor(color, worldLook.sky.top, worldLook.sky.tintAmount)
      : mixColor(color, look.tint, look.tintAmount);
  /** Pixel art: drawn at low resolution with sharp pixels. */
  const pixel = !options.sketch && manifest.display?.pixel === true;
  const renderer = new THREE.WebGLRenderer({
    antialias: !pixel,
    preserveDrawingBuffer: options.preserveDrawingBuffer,
  });
  // Without a GPU (QA's software renderer, the weakest devices) the scene is drawn at half the
  // resolution: every pixel costs, and a world's land fills the screen.
  const noGpu = softwareRendering(renderer);
  renderer.setPixelRatio(
    pixel ? PIXEL_RATIO : noGpu ? 0.5 : Math.min(globalThis.devicePixelRatio || 1, 1.5),
  );
  if (pixel) renderer.domElement.style.imageRendering = 'pixelated';
  renderer.setSize(width, height, false);
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  /**
   * The lit, film-like look (benchmark/results/character-quality-2026-11-24): soft light from
   * the surroundings on every model, tone mapping that keeps the colors, softer shadows, and
   * no cartoon outlines. Sketches (sneak peeks) keep their plain look.
   */
  const film = !options.sketch && !pixel;
  /**
   * The world's look (`display.look`, from the kid's picture; older games' moods map onto it):
   * one description every view draws the same way (`world-look.ts`, `world-look-apply.ts`).
   */
  const worldLook = resolveLook(manifest.display, noGpu ? 'software' : 'gpu');
  /**
   * A sky color the platform set in the look (the kid asked for "a black background", "a pink
   * sky", "night"): it is the background, over a theme's sky and the floor's or first layer's.
   */
  const lookColors = options.sketch ? undefined : manifest.display?.look?.colors;
  const askedSky = lookColors?.sky;
  const askedHorizon = lookColors?.horizon ?? askedSky;
  renderer.shadowMap.enabled = !options.sketch && worldLook.effects.shadows;
  if (film) {
    useLookToneMapping(renderer, worldLook);
    if (worldLook.effects.softShadows) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  const hudCanvas = document.createElement('canvas');
  hudCanvas.width = width;
  hudCanvas.height = height;
  for (const canvas of [renderer.domElement, hudCanvas]) {
    canvas.style.cssText = `position:absolute;left:0;top:0;${pixel && canvas === renderer.domElement ? 'image-rendering:pixelated;' : ''}`;
    container.appendChild(canvas);
  }
  const hud = hudCanvas.getContext('2d') as HudContext | null;

  // Fit the game in its parent, keeping its shape (like Phaser's FIT + CENTER_BOTH).
  const fit = () => {
    const pw = container.clientWidth || globalThis.innerWidth || width;
    const ph = container.clientHeight || globalThis.innerHeight || height;
    const scale = Math.min(pw / width, ph / height);
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    for (const canvas of [renderer.domElement, hudCanvas]) {
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.style.left = `${Math.round((pw - w) / 2)}px`;
      canvas.style.top = `${Math.round((ph - h) / 2)}px`;
    }
  };
  fit();
  globalThis.addEventListener('resize', fit);

  const scene = new THREE.Scene();
  // Walk-around games: a soft glowing ring under the hero, so kids can always find themselves.
  const heroRing = ground
    ? new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.5, 40),
        new THREE.MeshBasicMaterial({
          color: '#ffd166',
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        }),
      )
    : undefined;
  if (heroRing) {
    heroRing.rotation.x = -Math.PI / 2;
    heroRing.visible = false;
    scene.add(heroRing);
  }
  // Far enough to see the sky ring across the biggest scene (an expansive world is many
  // screens wide).
  const biggest = Math.max(
    width,
    height,
    ...manifest.scenes.map((sc) =>
      // Endless ground is only ever seen as far as the chunks around the hero.
      sc.ground?.endless ? ENDLESS_VIEW : Math.max(sc.size?.width ?? 0, sc.size?.height ?? 0),
    ),
  );
  const camera = new THREE.PerspectiveCamera(
    FOV,
    width / height,
    0.1,
    Math.max(400, biggest * UNIT * 3.2 + 60),
  );
  // In the scene so a far painting can ride along with it.
  scene.add(camera);
  const distance = (height * UNIT) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  const sky = new THREE.HemisphereLight(
    look.sky,
    look.ground,
    options.sketch ? 2.5 : look.skyLight,
  );
  scene.add(sky);
  /** The sky light, by a name the scene's sky picture doesn't hide. */
  const skyFill = sky;
  const sun = new THREE.DirectionalLight(look.sun, options.sketch ? 0 : look.sunLight);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const shadowSize = (Math.max(width, height) * UNIT) / 1.2;
  Object.assign(sun.shadow.camera, {
    left: -shadowSize,
    right: shadowSize,
    top: shadowSize,
    bottom: -shadowSize,
    near: 1,
    far: 120,
  });
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);
  if (film) lightWithLook(worldLook, sky, sun);
  if (film && worldLook.effects.softShadows) {
    // Soft reflections from a room made in code, so shiny and rough materials read as they were
    // made (Tyler's game reflects its sky the same way). Only on a GPU: worked out per pixel on
    // the CPU (QA's headless browser) it is too slow to keep the game at speed.
    const environment = new THREE.PMREMGenerator(renderer);
    scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture;
    environment.dispose();
    scene.environmentIntensity = 0.25;
    sun.shadow.radius = 4;
  }
  /**
   * Far things fade into the world's horizon color (Tyler's depth fog), or into `color` without a
   * look; no haze at all in space. Distances are in camera distances.
   */
  const lookFog = (color: string, near: number, far: number): THREE.Fog | null => {
    if (!film) return new THREE.Fog(color, distance * near, distance * far);
    const fog = worldLook.fog;
    return fog ? new THREE.Fog(fog.color, distance * fog.near, distance * fog.far) : null;
  };
  const GRASS_REPEAT = 320;
  /** A grass floor without a picture: painted grass in the world's grass color, repeated. */
  let grassTile: THREE.CanvasTexture | null | undefined;
  const grassFloor = (sw: number, sh: number): THREE.Texture | null => {
    grassTile ??= paintedGrass(
      layout?.land ? { ...worldLook, grass: layout.land } : worldLook,
      Boolean(layout?.land),
    );
    if (!grassTile) return null;
    const copy = grassTile.clone();
    copy.repeat.set(Math.max(1, sw / GRASS_REPEAT), Math.max(1, sh / GRASS_REPEAT));
    copy.needsUpdate = true;
    return copy;
  };
  /** Where the sun sits from what it lights (the look's height and side). */
  const sunFrom = film ? sunOffset(worldLook, 22) : new THREE.Vector3(-6, 20, 8);
  const placeSun = (x: number, y: number, z: number) => {
    sun.position.set(x + sunFrom.x, y + sunFrom.y, z + sunFrom.z);
    sun.target.position.set(x, y, z);
  };
  /** Bright things bloom a little, where the device can afford it. */
  const composer = film
    ? glowComposer(renderer, scene, camera, worldLook, width, height)
    : undefined;
  /** Small scenery (decorations: terrain nothing touches) casts no shadow: cleaner, cheaper. */
  const decorations = new Set(
    Object.entries(manifest.assets)
      .filter(([, a]) => a.kind === 'terrain')
      .map(([slot]) => slot)
      .filter((slot) => {
        const users = Object.values(manifest.entities).filter((e) => e.asset === slot);
        return users.length > 0 && users.every((e) => e.behaviors.length === 0);
      }),
  );

  // Shared geometry and materials per slot.
  const looks = new Map<
    string,
    {
      geometry: THREE.BufferGeometry;
      material: THREE.Material;
      edges?: THREE.EdgesGeometry;
      edgeMaterial?: THREE.LineBasicMaterial;
    }
  >();
  const lookFor = (slot: string) => {
    let look = looks.get(slot);
    if (!look) {
      const { shape, color } = placeholderFor(slot, manifest.assets[slot]!);
      const geometry = shapeGeometry(shape);
      if (options.sketch) {
        // On dark graph paper a dark color would vanish: pencils are at least mid-bright.
        const pencil =
          new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }).l < 0.45
            ? lighten(color, 0.45)
            : color;
        look = {
          geometry,
          material: new THREE.MeshBasicMaterial({
            color: pencil,
            transparent: true,
            opacity: 0.4,
            depthWrite: false,
          }),
          // Balls have no sharp edges, so they get a pencil ring facing the camera instead.
          edges: new THREE.EdgesGeometry(
            shape === 'circle' ? new THREE.CircleGeometry(0.5, 32) : geometry,
            30,
          ),
          edgeMaterial: new THREE.LineBasicMaterial({ color: lighten(pencil, 0.15) }),
        };
      } else {
        const picture = manifest.assets[slot]?.kind === 'terrain' ? pictures.get(slot) : undefined;
        look = {
          geometry,
          material: picture
            ? new THREE.MeshStandardMaterial({ map: picture, roughness: 0.8, metalness: 0 })
            : new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 }),
        };
      }
      looks.set(slot, look);
    }
    return look;
  };

  const placeholder = (slot: string): THREE.Object3D => {
    const look = lookFor(slot);
    const mesh = new THREE.Mesh(look.geometry, look.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (look.edges && look.edgeMaterial)
      mesh.add(new THREE.LineSegments(look.edges, look.edgeMaterial));
    return mesh;
  };

  // Models: loaded once per slot, then cloned for each entity. Same-site files only (lockdown).
  const models = new Map<string, LoadedModel>();
  const modelSlots = new Set(
    options.sketch ? [] : options.slots.filter((s) => s.source === 'model').map((s) => s.slot),
  );
  const gltfLoader = new GLTFLoader();
  /** A model, with the nature kit's trees and plants in natural colors (`kit-colors.ts`). */
  const loadModel = async (url: string) => {
    const gltf = await gltfLoader.loadAsync(url);
    naturalColors(gltf.scene, url, worldLook.grass);
    return gltf;
  };
  let destroyed = false;
  // Every model loads before the game starts (as 2D games load their art first), so the
  // first frame a kid sees already has the real models. A model that fails to load falls
  // back to its placeholder shape.
  const loading = options.slots
    .filter((r): r is Extract<ResolvedSlot, { source: 'model' }> => r.source === 'model')
    .filter(() => !options.sketch)
    .map((resolved) =>
      loadModel(resolved.url).then(
        (gltf) => {
          let skinned = false;
          gltf.scene.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
            if ((child as THREE.SkinnedMesh).isSkinnedMesh) skinned = true;
          });
          const person = isPerson(gltf.scene, skinned);
          const root = normalized(gltf.scene, person);
          models.set(resolved.slot, {
            person,
            root,
            size: new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()),
            flat: sideShare(root) < FLAT_SHARE,
            clips: gltf.animations,
            skinned,
          });
        },
        () => {
          console.warn(
            `Sparkplay: couldn't load the model for slot "${resolved.slot}"; using a placeholder.`,
          );
          modelSlots.delete(resolved.slot);
        },
      ),
    );

  // Pictures for background and terrain slots (a world's look drawn from the kid's picture):
  // a background layer becomes a far painting (side-on) or the floor and the sky around the
  // play area (walk-around); a terrain slot's blocks are covered with its picture. They load
  // with the models; one that fails keeps the drawn look.
  const pictures = new Map<string, THREE.Texture>();
  const textureLoader = new THREE.TextureLoader();
  const toLoad = new Set(picturesToLoad(options.slots, manifest.assets, options.sketch));
  for (const resolved of options.slots) {
    if (!toLoad.has(resolved.slot) || resolved.source !== 'image') continue;
    loading.push(
      textureLoader.loadAsync(resolved.url).then(
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.wrapS = THREE.MirroredRepeatWrapping;
          texture.wrapT = THREE.RepeatWrapping;
          pictures.set(resolved.slot, texture);
        },
        () => {
          console.warn(`Sparkplay: couldn't load the picture for slot "${resolved.slot}".`);
        },
      ),
    );
  }

  // A world theme (walk-around 3D games): the room's pieces load with the models; if any
  // piece is missing the game keeps the drawn floor and walls.
  const theme =
    ground && !options.sketch && isThemeId(manifest.display?.theme)
      ? THEMES[manifest.display.theme]
      : undefined;
  const themeParts = new Map<string, THREE.Object3D>();
  let themeReady = false;
  if (theme) {
    const pieces = themePieces(theme);
    loading.push(
      Promise.all(
        pieces.map((piece) =>
          loadModel(`models/${theme.pack}/${piece}.glb`).then((gltf) => {
            themeParts.set(piece, gltf.scene);
          }),
        ),
      ).then(
        () => {
          themeReady = true;
          shownScene = -1;
        },
        () => {
          console.warn('Sparkplay: the world theme did not load; using the drawn floor.');
        },
      ),
    );
  }

  // A backdrop (side-view games): its models load with the others; any that fail are left out.
  const backdropId =
    !ground &&
    !options.sketch &&
    (GAME_BACKDROPS as readonly string[]).includes(manifest.display?.backdrop ?? '')
      ? (manifest.display!.backdrop as GameBackdrop)
      : undefined;
  const backdropParts = new Map<string, THREE.Object3D>();
  if (backdropId)
    for (const ref of backdropRefs(backdropId))
      loading.push(
        loadModel(`models/${ref}.glb`).then(
          (gltf) => {
            backdropParts.set(ref, gltf.scene);
            shownScene = -1;
          },
          () => console.warn(`Sparkplay: backdrop model ${ref} did not load; leaving it out.`),
        ),
      );

  /** An object for a slot: its model when loaded, else the placeholder shape. */
  const glow = options.sketch ? null : glowTexture();
  /** A collectible's drawing, wrapped with its glow (see `Drawn.shine`). */
  const shine = (d: Drawn): Drawn => {
    if (!glow || manifest.assets[d.slot]?.kind !== 'collectible') return d;
    const group = new THREE.Group();
    group.add(d.object);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.6,
      }),
    );
    sprite.scale.setScalar(SHINE_GLOW);
    sprite.renderOrder = -1;
    group.add(sprite);
    return {
      ...d,
      object: group,
      shine: { inner: d.object, glow: sprite, spins: !d.waitingForModel && models.has(d.slot) },
    };
  };
  // Outlines made characters read as flat cartoon stickers; the film look shades them instead.
  const outlineMaterial = look.outline && !film ? makeOutlineMaterial(look.outline) : null;
  /** A soft outline round characters and things (not ground), in the mood's color. */
  const outlined = (d: Drawn): Drawn => {
    if (outlineMaterial && manifest.assets[d.slot]?.kind !== 'terrain')
      addOutline(d.object, outlineMaterial);
    return d;
  };
  const make = (slot: string): Drawn => {
    const d = shine(outlined(makeDrawing(slot)));
    // Glowing slots (lamps, windows, crystals) shine with their own color.
    if (film && worldLook.glowing.has(slot) && !d.waitingForModel) makeGlow(d.object, 0.9);
    if (decorations.has(slot))
      d.object.traverse((child) => {
        child.castShadow = false;
      });
    return d;
  };
  /** How high something stands on a shaped ground (world pixels; 0 on a flat floor). */
  const liftOf = (e: { x: number; y: number; z?: number | undefined }): number => {
    const shape = session.world.scene.ground;
    if (!shape) return 0;
    return e.z ?? groundHeight(shape, session.world.sceneSize, e.x, e.y) ?? 0;
  };
  const makeDrawing = (slot: string): Drawn => {
    const model = models.get(slot);
    const def = manifest.assets[slot];
    const motion = def && 'motion' in def ? def.motion : undefined;
    if (model && motion && model.clips.length === 0) {
      const { object, feet } = onFeet(
        model.skinned ? cloneSkinned(model.root) : model.root.clone(true),
      );
      return { object, slot, waitingForModel: false, moves: { motion, feet } };
    }
    if (model) {
      const object = model.skinned ? cloneSkinned(model.root) : model.root.clone(true);
      const person = model.person;
      const rigged = model.skinned;
      if (model.clips.length === 0) return { object, slot, waitingForModel: false, person, rigged };
      return {
        object,
        slot,
        waitingForModel: false,
        person,
        rigged,
        mixer: new THREE.AnimationMixer(object),
        clips: new Map(model.clips.map((c) => [c.name, c])),
      };
    }
    return { object: placeholder(slot), slot, waitingForModel: modelSlots.has(slot) };
  };

  // Backgrounds: the sky color, plus far-off hills for each extra layer (depth gives parallax).
  const backdrop = new THREE.Group();
  scene.add(backdrop);
  /** Side-on games may look below the scene (GROUND_BAND): that strip is more ground. */
  const addGroundFill = (sw: number, sh: number) => {
    const band = session.world.groundBand;
    if (band <= 0) return;
    // With a model for the level's lowest ground, the band is more rows of that ground (the
    // castle road goes on in bricks, the meadow in grass blocks) instead of one flat box.
    const lowest = options.sketch ? undefined : lowestGround();
    if (lowest) {
      const { root, w, h } = lowest;
      const depth = depthFor('terrain', w, h);
      // Each row down darker, so the ground fades into soil behind the buttons (the lights are
      // bright: a model's colors only look darker well below 1).
      for (let y = sh + h / 2, row = 0; y - h / 2 < sh + band; y += h, row++) {
        const copies: THREE.Matrix4[] = [];
        for (let x = w / 2 - w; x - w / 2 < sw + w; x += w)
          copies.push(
            new THREE.Matrix4()
              .makeTranslation(x * UNIT, -y * UNIT, 0)
              .multiply(new THREE.Matrix4().makeScale(w * UNIT * 1.02, h * UNIT, depth * UNIT)),
          );
        addInstanced(root, copies, false, 0.42 * 0.6 ** row);
      }
      return;
    }
    const color = options.sketch
      ? '#2c2c38'
      : groundFillColor(manifest, session.world.liveEntities);
    const depth = 128;
    // With a picture for the ground, the band is that ground (the candy path goes on below).
    const groundPicture = options.sketch ? undefined : lowestGroundPicture();
    const fill = new THREE.Mesh(
      new THREE.BoxGeometry(sw * UNIT + 40, band * UNIT, depth * UNIT),
      groundPicture
        ? new THREE.MeshStandardMaterial({ map: tiled(groundPicture, sw + 40, band), roughness: 1 })
        : new THREE.MeshStandardMaterial({ color, roughness: 1 }),
    );
    fill.position.set((sw * UNIT) / 2, -(sh + band / 2) * UNIT, 0);
    fill.receiveShadow = true;
    backdrop.add(fill);
  };

  /** The model and tile size of the scene's lowest ground that has a model, if any. */
  const lowestGround = (): { root: THREE.Object3D; w: number; h: number } | undefined => {
    let found: { slot: string; y: number; w: number; h: number } | undefined;
    for (const e of session.world.liveEntities) {
      const slot = manifest.entities[e.entity]?.asset;
      if (slot === undefined || manifest.assets[slot]?.kind !== 'terrain' || !models.has(slot))
        continue;
      // Tiles, not long strips (a strip stretched into rows would look squashed).
      if (e.width > e.height * 3) continue;
      if (!found || e.y > found.y) found = { slot, y: e.y, w: e.width, h: e.height };
    }
    const model = found && models.get(found.slot);
    return model && found ? { root: model.root, w: found.w, h: found.h } : undefined;
  };

  /** The picture of the scene's lowest ground, when its slot has one. */
  const lowestGroundPicture = (): THREE.Texture | undefined => {
    let found: { slot: string; y: number } | undefined;
    for (const e of session.world.liveEntities) {
      const slot = manifest.entities[e.entity]?.asset;
      if (slot === undefined || manifest.assets[slot]?.kind !== 'terrain' || !pictures.has(slot))
        continue;
      if (!found || e.y > found.y) found = { slot, y: e.y };
    }
    return found && pictures.get(found.slot);
  };

  /** A copy of a picture repeated once every PICTURE_REPEAT world pixels over w x h. */
  const PICTURE_REPEAT = 160;
  const tiled = (picture: THREE.Texture, w: number, h: number): THREE.Texture => {
    const copy = picture.clone();
    copy.wrapS = THREE.RepeatWrapping;
    copy.wrapT = THREE.RepeatWrapping;
    copy.repeat.set(Math.max(1, w / PICTURE_REPEAT), Math.max(1, h / PICTURE_REPEAT));
    copy.needsUpdate = true;
    return copy;
  };

  /** One repeat of the floor pattern every FLOOR_REPEAT world pixels. */
  const FLOOR_REPEAT = 200;
  const floorTexture = (style: FloorStyle, color: string, slot: string, sw: number, sh: number) => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = FLOOR_TILE_PX;
    canvas.height = FLOOR_TILE_PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    drawFloor(ctx, style, color, slot);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(sw / FLOOR_REPEAT, sh / FLOOR_REPEAT);
    texture.anisotropy = 4;
    return texture;
  };
  /** Low walls around the play area, so it reads as a room or a field. */
  const addWalls = (sw: number, sh: number, color: string) => {
    const thick = 24;
    const tall = 56;
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    const walls: [number, number, number, number][] = [
      [sw / 2, -thick / 2, sw + thick * 2, thick],
      [sw / 2, sh + thick / 2, sw + thick * 2, thick],
      [-thick / 2, sh / 2, thick, sh],
      [sw + thick / 2, sh / 2, thick, sh],
    ];
    for (const [x, z, w, d] of walls) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w * UNIT, tall * UNIT, d * UNIT), material);
      wall.position.set(x * UNIT, (tall / 2) * UNIT, z * UNIT);
      wall.castShadow = true;
      wall.receiveShadow = true;
      backdrop.add(wall);
    }
  };

  /** The theme's room, one instanced mesh per piece part (hundreds of tiles, few draw calls). */
  const addRoom = () => {
    if (!theme) return;
    const room = layoutRoom(
      theme,
      session.world.sceneSize.width,
      session.world.sceneSize.height,
      manifest.title ?? 'room',
    );
    const byPiece = new Map<string, Placement[]>();
    for (const p of room.placements) byPiece.set(p.piece, [...(byPiece.get(p.piece) ?? []), p]);
    const place = new THREE.Matrix4();
    const turn = new THREE.Matrix4();
    const size = new THREE.Matrix4();
    for (const [piece, list] of byPiece) {
      const root = themeParts.get(piece);
      if (!root) continue;
      root.updateMatrixWorld(true);
      root.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        // A cheaper material than the model's own (the room is most of the screen, and phones
        // pay per pixel); same texture and color.
        const source = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as
          THREE.MeshStandardMaterial | undefined;
        const material = new THREE.MeshLambertMaterial({
          map: source?.map ?? null,
          color: source?.color ?? new THREE.Color('#ffffff'),
        });
        const instanced = new THREE.InstancedMesh(mesh.geometry, material, list.length);
        list.forEach((p, i) => {
          place.makeTranslation(p.x * UNIT, p.lift * UNIT, p.y * UNIT);
          turn.makeRotationY(p.turn);
          size.makeScale(p.size * UNIT, p.size * UNIT, p.size * UNIT);
          instanced.setMatrixAt(
            i,
            place.clone().multiply(turn).multiply(size).multiply(mesh.matrixWorld),
          );
        });
        // Floors take shadows; only furniture casts them (walls stand at the edges).
        instanced.receiveShadow = true;
        instanced.castShadow = list[0]!.kind === 'prop';
        backdrop.add(instanced);
      });
    }
    const themeSky = askedHorizon ?? theme.sky;
    scene.background = new THREE.Color(tinted(themeSky));
    scene.fog = new THREE.Fog(tinted(themeSky), distance * 1.4, distance * 4);
    sky.color.set(theme.light.sky);
    sky.groundColor.set(theme.light.ground);
    sun.color.set(theme.light.sun);
    sky.intensity = theme.light.skyIntensity;
    sun.intensity = theme.light.sunIntensity;
    if (theme.stars) backdrop.add(starfield(room.bounds));
  };

  /** Small stars far above and around the room (fixed positions, so every frame matches). */
  const starfield = (bounds: { x0: number; y0: number; x1: number; y1: number }) => {
    const cx = ((bounds.x0 + bounds.x1) / 2) * UNIT;
    const cz = ((bounds.y0 + bounds.y1) / 2) * UNIT;
    const radius = distance * 3;
    const positions: number[] = [];
    let a = 12345;
    const rand = () => {
      a = (a * 1103515245 + 12345) % 2147483648;
      return a / 2147483648;
    };
    for (let i = 0; i < 700; i++) {
      const theta = rand() * Math.PI * 2;
      const up = 0.05 + rand() * 0.95;
      const flat = Math.sqrt(1 - up * up);
      positions.push(
        cx + Math.cos(theta) * flat * radius,
        up * radius,
        cz + Math.sin(theta) * flat * radius,
      );
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ color: '#ffffff', size: 2, sizeAttenuation: false, fog: false }),
    );
  };

  /**
   * Rolling hills on the horizon round a walk-around floor, so looking ahead from behind the
   * hero shows land, not half a screen of empty sky. Fixed positions (every frame matches).
   */
  const addHorizon = (sw: number, sh: number, style: FloorStyle, floor: string) => {
    // The far hills take the world's ground color (green hills at night or in space looked wrong).
    const base = film
      ? shade(worldLook.grass, -0.05)
      : style === 'grass'
        ? '#5f9e4f'
        : style === 'ice'
          ? '#e6f0fb'
          : shade(floor, -0.15);
    const cx = (sw * UNIT) / 2;
    const cz = (sh * UNIT) / 2;
    const reach = Math.max(sw, sh) * UNIT;
    // Ground out to the hills, a little below the floor, so no sky shows between them.
    const land = new THREE.Mesh(
      new THREE.CircleGeometry(reach * 3, 48),
      new THREE.MeshStandardMaterial({ color: shade(base, -0.05), roughness: 1 }),
    );
    land.rotation.x = -Math.PI / 2;
    land.position.set(cx, -0.02, cz);
    land.receiveShadow = true;
    backdrop.add(land);
    for (let ring = 0; ring < 2; ring++) {
      const material = new THREE.MeshStandardMaterial({
        color: shade(base, ring === 0 ? 0 : -0.12),
        roughness: 1,
      });
      const count = 18 + ring * 6;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + ring * 0.13;
        const wobble = Math.sin(i * 12.9898 + ring * 78.233) * 0.5 + 0.5;
        const r = reach * (0.22 + wobble * 0.18) * (1 + ring * 0.5);
        const d = reach * (0.75 + ring * 0.55);
        const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10), material);
        hill.scale.y = 0.45;
        hill.position.set(cx + Math.cos(angle) * d, -r * 0.12, cz + Math.sin(angle) * d * 1.1);
        backdrop.add(hill);
      }
    }
  };

  /**
   * Many copies of a loaded model as instanced meshes (one per part): `place` gives each copy's
   * matrix, before the part's own transform. Cheap material: backdrops fill the screen.
   */
  const addInstanced = (
    root: THREE.Object3D,
    copies: THREE.Matrix4[],
    castShadow: boolean,
    /** Darker (below 1) or lighter: multiplies the model's colors, e.g. to shade rows. */
    shade = 1,
  ) => {
    root.updateMatrixWorld(true);
    root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || copies.length === 0) return;
      const source = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as
        THREE.MeshStandardMaterial | undefined;
      const material = new THREE.MeshLambertMaterial({
        map: source?.map ?? null,
        color: (source?.color ?? new THREE.Color('#ffffff')).clone().multiplyScalar(shade),
      });
      const instanced = new THREE.InstancedMesh(mesh.geometry, material, copies.length);
      copies.forEach((m, i) => instanced.setMatrixAt(i, m.clone().multiply(mesh.matrixWorld)));
      instanced.receiveShadow = true;
      instanced.castShadow = castShadow;
      backdrop.add(instanced);
    });
  };

  /**
   * The backdrop behind a side-view level: rows of models, clouds, planets, stars. In front of a
   * far painting (a world's look) only the rows: the painting is the sky.
   */
  const addBackdrop = (sw: number, sh: number, rowsOnly = false) => {
    if (!backdropId) return;
    const def = BACKDROPS[backdropId];
    const items = layoutBackdrop(backdropId, sw * UNIT, sh * UNIT, manifest.title ?? 'level');
    const byRef = new Map<string, THREE.Matrix4[]>();
    const box = new THREE.Box3();
    const heights = new Map<string, number>();
    const cloudMaterial = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const puff = new THREE.SphereGeometry(1, 14, 10);
    for (const item of items) {
      if (rowsOnly && item.kind !== 'model') continue;
      if (item.kind === 'model') {
        const root = backdropParts.get(item.ref);
        if (!root) continue;
        if (!heights.has(item.ref))
          heights.set(item.ref, box.setFromObject(root).getSize(new THREE.Vector3()).y || 1);
        const scale = item.height / heights.get(item.ref)!;
        const m = new THREE.Matrix4()
          .makeTranslation(item.x, item.y, item.z)
          .multiply(new THREE.Matrix4().makeRotationY(item.turn))
          .multiply(new THREE.Matrix4().makeScale(scale, scale, scale));
        byRef.set(item.ref, [...(byRef.get(item.ref) ?? []), m]);
      } else if (item.kind === 'cloud') {
        // A cloud: a few white puffs in a row, flatter than they are wide.
        const cloud = new THREE.Group();
        for (let k = 0; k < 4; k++) {
          const ball = new THREE.Mesh(puff, cloudMaterial);
          const r = item.size * (k === 1 || k === 2 ? 1 : 0.7);
          ball.scale.set(r, r * 0.75, r);
          ball.position.set(
            (k - 1.5) * item.size * 0.9,
            k === 1 || k === 2 ? item.size * 0.2 : 0,
            0,
          );
          cloud.add(ball);
        }
        cloud.position.set(item.x, item.y, item.z);
        backdrop.add(cloud);
      } else {
        const planet = new THREE.Mesh(
          new THREE.SphereGeometry(item.size, 24, 16),
          new THREE.MeshLambertMaterial({ color: item.color }),
        );
        planet.position.set(item.x, item.y, item.z);
        if (item.ring) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(item.size * 1.4, item.size * 1.9, 40),
            new THREE.MeshBasicMaterial({ color: shade(item.color, 0.3), side: THREE.DoubleSide }),
          );
          ring.rotation.x = Math.PI / 2.6;
          planet.add(ring);
        }
        backdrop.add(planet);
      }
    }
    for (const [ref, copies] of byRef) addInstanced(backdropParts.get(ref)!, copies, false);
    if (def.stars && !rowsOnly) {
      const positions: number[] = [];
      let a = 99;
      const rand = () => (a = (a * 1103515245 + 12345) % 2147483648) / 2147483648;
      for (let i = 0; i < 500; i++)
        positions.push(-40 + rand() * (sw * UNIT + 80), -sh * UNIT + rand() * sh * UNIT * 1.6, -70);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      backdrop.add(
        new THREE.Points(
          geometry,
          new THREE.PointsMaterial({
            color: '#ffffff',
            size: 2,
            sizeAttenuation: false,
            fog: false,
          }),
        ),
      );
    }
  };

  /** Side-on framing (see `framing.ts`): the share of the view shown, and where it looks. */
  let frameShare = 1;
  let framing: Framing = { scale: 1, centerX: width / 2, centerY: height / 2 };
  /** The far painting of a side-on game (a child of the camera), when its scene has one. */
  /** The sky panorama ring of a walk-around game, if it has one. */
  let skyRing: { mesh: THREE.Mesh; tall: number } | undefined;
  let painting: (THREE.Mesh & { userData: { parallax: number; across: number } }) | undefined;
  const PAINTING_DISTANCE = 300;
  const addPainting = (picture: THREE.Texture, parallax: number) => {
    // Sized to fill the view at its distance, the picture's own shape kept (it repeats sideways).
    const tall = 2 * PAINTING_DISTANCE * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const wide = tall * (width / height);
    const image = picture.image as { width?: number; height?: number } | undefined;
    const aspect = image?.width && image.height ? image.width / image.height : 1.5;
    const map = picture.clone();
    map.wrapS = THREE.MirroredRepeatWrapping;
    map.repeat.set(paintingRepeat(wide / tall, aspect), 1);
    map.needsUpdate = true;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(wide, tall),
      new THREE.MeshBasicMaterial({ map, fog: false, depthWrite: false }),
    ) as unknown as NonNullable<typeof painting>;
    mesh.position.set(0, 0, -PAINTING_DISTANCE);
    mesh.renderOrder = -1;
    mesh.userData = { parallax, across: paintingRepeat(wide / tall, aspect) * tall };
    camera.add(mesh);
    painting = mesh;
  };
  /** The color along the top or bottom of a loaded picture, or undefined if it can't be read. */
  const pictureEdge = (picture: THREE.Texture, edge: 'top' | 'bottom'): string | undefined => {
    if (typeof document === 'undefined') return undefined;
    try {
      const size = 32;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      if (!context) return undefined;
      context.drawImage(picture.image as CanvasImageSource, 0, 0, size, size);
      const data = context.getImageData(0, 0, size, size).data;
      return (edge === 'top' ? topColor : bottomColor)(data, size, size);
    } catch {
      return undefined;
    }
  };
  const pictureBottom = (picture: THREE.Texture): string | undefined =>
    pictureEdge(picture, 'bottom');
  const addPanorama = (
    sw: number,
    sh: number,
    picture: THREE.Texture,
    floorPicture: THREE.Texture | undefined,
    floorColor: string,
    withLand = true,
  ) => {
    // A ring of sky and far scenery around the play area, seen from inside.
    const radius =
      Math.max(sw, sh) * UNIT * 1.4 + 20 + (layoutNow() ? SURROUND_REACH * UNIT * 1.3 : 0);
    const ring = (): void => {
      const tall = radius * 0.9;
      const map = picture.clone();
      map.wrapS = THREE.MirroredRepeatWrapping;
      const image = picture.image as { width?: number; height?: number } | undefined;
      const aspect = image?.width && image.height ? image.width / image.height : 1;
      // The ring is twice the picture's height: the picture fills its top half and its bottom
      // row stretches down the lower half, so looking down past the land never finds an edge.
      map.wrapT = THREE.ClampToEdgeWrapping;
      map.repeat.set(panoramaRepeats(aspect, radius, tall), 2);
      map.offset.set(0, -1);
      map.needsUpdate = true;
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, tall * 2, 48, 1, true),
        new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false }),
      );
      // The picture's bottom at the floor until the camera places it (see SKY_HORIZON).
      mesh.position.set((sw * UNIT) / 2, 0, (sh * UNIT) / 2);
      backdrop.add(mesh);
      // Its horizon follows the camera's eye height (set each frame), so the far scenery and
      // the sky stay in view as the hero climbs.
      skyRing = { mesh, tall };
    };
    if (!withLand) {
      ring();
      return;
    }
    // Ground out to the ring, a little below the floor and in the floor's own picture, so the
    // world goes on past the walls (no gap of empty sky between them and the scenery).
    const reach = (radius * 2) / UNIT;
    const land = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 64),
      new THREE.MeshStandardMaterial({
        color: floorPicture ? '#e4e4e4' : shade(floorColor, -0.1),
        roughness: 1,
        ...(floorPicture && { map: tiled(floorPicture, reach, reach) }),
      }),
    );
    land.rotation.x = -Math.PI / 2;
    land.position.set((sw * UNIT) / 2, -0.02, (sh * UNIT) / 2);
    land.receiveShadow = true;
    backdrop.add(land);
    ring();
  };
  /**
   * A shaped ground (`scene.ground`): its land model fitted to its area (the same fit its
   * heights were read with), or, without one, the heights drawn as a smooth hillside in the
   * floor's picture or pattern; places with no land are left open. An expansive world's ground
   * `around` the land is drawn the same way, in the floor's picture, where the land has none.
   */
  const addLand = (
    shape: Ground,
    sw: number,
    sh: number,
    floor: THREE.Texture | null | undefined,
  ): void => {
    const size = { width: sw, height: sh };
    const area = landArea(shape, size);
    const model = models.get(shape.slot);
    if (model) {
      const land = model.root.clone(true);
      const box = new THREE.Box3().setFromObject(land);
      const fit = groundFit(box, { width: area.width, height: area.height });
      const holder = new THREE.Group();
      holder.add(land);
      holder.scale.setScalar(fit.scale * UNIT);
      holder.position.set(
        (area.x + fit.offsetX) * UNIT,
        fit.offsetHeight * UNIT,
        (area.y + fit.offsetY) * UNIT,
      );
      backdrop.add(holder);
    } else {
      hillside(
        shape.heights,
        (c, r) => gridPoint(shape, size, c, r),
        () => false,
        floor,
      );
    }
    if (shape.endless) {
      endless = { shape, size, floor };
      const start = session.world.player;
      keepEndlessAround(start?.x ?? area.x + area.width / 2, start?.y ?? area.y + area.height / 2);
    }
    const around = shape.around;
    if (around) {
      hillside(
        around,
        (c, r) => aroundPoint(around, size, c, r),
        (x, y) => landHeight(shape, size, x, y) !== null,
        floor,
      );
      for (const [i, field] of (around.scatter ?? []).entries()) scatter(shape, size, field, i);
    }
  };
  /**
   * One kind of scenery scattered over an expansive world's ground (`around.scatter`): its model
   * about every `spacing` pixels on a jittered grid (the same places every time), drawn in
   * batches per area so only the areas in view are drawn. Not on the land, near the world's edge
   * or the hero's start.
   */
  const scatter = (
    shape: Ground,
    size: { width: number; height: number },
    field: NonNullable<NonNullable<Ground['endless']>['scatter']>[number],
    index: number,
    within?: { x: number; y: number; width: number; height: number },
    into: THREE.Object3D = backdrop,
  ): void => {
    const model = models.get(field.slot);
    if (!model) return;
    const places = scatterSites(shape, size, field, index, session.world.sceneryClear, within);
    // The model's meshes, each with its place in the model.
    model.root.updateMatrixWorld(true);
    const parts: { mesh: THREE.Mesh; matrix: THREE.Matrix4 }[] = [];
    model.root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && !(child as THREE.SkinnedMesh).isSkinnedMesh)
        parts.push({ mesh, matrix: mesh.matrixWorld.clone() });
    });
    if (parts.length === 0) return;
    // Batches by area, so the camera skips the ones out of view.
    const areas = new Map<string, typeof places>();
    for (const p of places) {
      const key = `${Math.floor(p.x / SCATTER_AREA)},${Math.floor(p.y / SCATTER_AREA)}`;
      areas.set(key, [...(areas.get(key) ?? []), p]);
    }
    const scale = field.size * UNIT;
    const place = new THREE.Matrix4();
    const turn = new THREE.Matrix4();
    const grow = new THREE.Matrix4();
    for (const batch of areas.values())
      for (const { mesh, matrix } of parts) {
        const instanced = new THREE.InstancedMesh(mesh.geometry, mesh.material, batch.length);
        batch.forEach((p, n) => {
          const h = groundHeight(shape, size, p.x, p.y) ?? 0;
          place.makeTranslation(p.x * UNIT, h * UNIT + scale / 2, p.y * UNIT);
          turn.makeRotationY(p.turn);
          grow.makeScale(scale * p.grow, scale * p.grow, scale * p.grow);
          instanced.setMatrixAt(n, place.clone().multiply(turn).multiply(grow).multiply(matrix));
        });
        instanced.computeBoundingSphere();
        instanced.castShadow = false;
        instanced.receiveShadow = true;
        into.add(instanced);
      }
  };
  /** Heights on a grid drawn as a smooth hillside, without cells that `covered` says are land. */
  const hillside = (
    grid: { columns: number; rows: number; data: readonly number[] },
    point: (column: number, row: number) => { x: number; y: number },
    covered: (x: number, y: number) => boolean,
    floor: THREE.Texture | null | undefined,
    into: THREE.Object3D = backdrop,
    /** A colour each point of the ground is tinted (endless ground's regions). */
    tint?: (x: number, y: number) => readonly [number, number, number],
  ): void => {
    const { columns, rows, data } = grid;
    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < columns; c++) {
        const p = point(c, r);
        positions.push(p.x * UNIT, Math.max(0, data[r * columns + c]!) * UNIT, p.y * UNIT);
        uvs.push(p.x / PICTURE_REPEAT, 1 - p.y / PICTURE_REPEAT);
        if (tint) colors.push(...tint(p.x, p.y));
      }
    const indices: number[] = [];
    for (let r = 0; r < rows - 1; r++)
      for (let c = 0; c < columns - 1; c++) {
        const a = r * columns + c;
        const corners = [a, a + 1, a + columns, a + columns + 1];
        if (corners.some((v) => data[v]! < 0)) continue;
        const middle = point(c + 0.5, r + 0.5);
        if (covered(middle.x, middle.y)) continue;
        indices.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    if (tint) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const map = floor?.clone();
    if (map) {
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      // The hillside's own coordinates already repeat the picture; don't repeat it twice.
      map.repeat.set(1, 1);
      map.needsUpdate = true;
    }
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.95,
        vertexColors: Boolean(tint),
        ...(map && { map }),
      }),
    );
    mesh.receiveShadow = true;
    into.add(mesh);
  };
  /**
   * Endless ground (`ground.endless`), drawn chunk by chunk around the camera: hills and their
   * scattered scenery made as the hero walks, dropped behind it.
   */
  let endless:
    { shape: Ground; size: SceneSize; floor: THREE.Texture | null | undefined } | undefined;
  const endlessChunks = new Map<string, THREE.Group>();
  const keepEndlessAround = (x: number, y: number): void => {
    if (!endless) return;
    const { shape, size, floor } = endless;
    const cx = Math.floor(x / ENDLESS_CHUNK);
    const cy = Math.floor(y / ENDLESS_CHUNK);
    const wanted = new Set<string>();
    for (let dy = -ENDLESS_REACH; dy <= ENDLESS_REACH; dy++)
      for (let dx = -ENDLESS_REACH; dx <= ENDLESS_REACH; dx++) wanted.add(`${cx + dx},${cy + dy}`);
    for (const [key, group] of endlessChunks)
      if (!wanted.has(key)) {
        backdrop.remove(group);
        group.traverse((child) => {
          const mesh = child as THREE.Mesh;
          // Scattered models share their geometry with the loaded model: only the hills' own.
          if (mesh.isMesh && !(child as THREE.InstancedMesh).isInstancedMesh)
            mesh.geometry.dispose();
        });
        endlessChunks.delete(key);
      }
    for (const key of wanted) {
      if (endlessChunks.has(key)) continue;
      const [col, row] = key.split(',').map(Number) as [number, number];
      const group = new THREE.Group();
      const n = ENDLESS_POINTS;
      const origin = { x: col * ENDLESS_CHUNK, y: row * ENDLESS_CHUNK };
      const point = (c: number, r: number) => ({
        x: origin.x + (c * ENDLESS_CHUNK) / (n - 1),
        y: origin.y + (r * ENDLESS_CHUNK) / (n - 1),
      });
      const data: number[] = [];
      for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++) {
          const p = point(c, r);
          const inside = p.x >= 0 && p.y >= 0 && p.x <= size.width && p.y <= size.height;
          data.push(inside ? endlessHeight(shape, size, p.x, p.y) : -1);
        }
      const seed = shape.endless?.seed ?? 0;
      hillside(
        { columns: n, rows: n, data },
        point,
        (px, py) => landHeight(shape, size, px, py) !== null,
        floor,
        group,
        (px, py) => REGION_TINTS[regionAt(px, py, seed)] ?? REGION_TINTS[0]!,
      );
      const within = { ...origin, width: ENDLESS_CHUNK, height: ENDLESS_CHUNK };
      for (const [i, field] of (shape.endless?.scatter ?? []).entries())
        scatter(shape, size, field, i, within, group);
      backdrop.add(group);
      endlessChunks.set(key, group);
    }
  };
  const showBackground = () => {
    frameShare =
      !ground && !above && !options.sketch && canFrame(manifest)
        ? frameScale({
            viewHeight: height,
            sceneHeight: session.world.sceneSize.height,
            band: session.world.groundBand,
            top: contentTop(manifest, session.world.liveEntities),
          })
        : 1;
    backdrop.clear();
    skyRing = undefined;
    if (painting) {
      camera.remove(painting);
      painting = undefined;
    }
    const layers = session.world.scene.background ?? [];
    const first = layers[0];
    if (options.sketch) {
      scene.background = new THREE.Color('#23232e');
      const size =
        Math.max(session.world.sceneSize.width, session.world.sceneSize.height) * UNIT * 3;
      const grid = new THREE.GridHelper(size, Math.round(size / 0.5), 0x3a3a48, 0x2c2c38);
      if (ground) {
        grid.position.set(
          (session.world.sceneSize.width * UNIT) / 2,
          0,
          (session.world.sceneSize.height * UNIT) / 2,
        );
      } else {
        grid.rotation.x = Math.PI / 2;
        grid.position.set(
          (session.world.sceneSize.width * UNIT) / 2,
          -(session.world.sceneSize.height * UNIT) / 2,
          -4,
        );
      }
      backdrop.add(grid);
      if (!ground) addGroundFill(session.world.sceneSize.width, session.world.sceneSize.height);
      return;
    }
    const skyColor = first
      ? placeholderFor(first.slot, manifest.assets[first.slot]!).color
      : options.backgroundColor;
    const { width: sw, height: sh } = session.world.sceneSize;
    // A world's land (a shaped ground) is the whole place: it wins over a theme's room.
    if (ground && themeReady && !session.world.scene.ground) {
      addRoom();
      return;
    }
    if (ground) {
      // The first layer is the floor, tiled in a pattern that fits its name, with low walls
      // around the play area and a sky that fits the setting.
      const style = first ? floorStyle(first.slot) : 'tiles';
      const horizon = askedHorizon ?? SKY_BY_FLOOR[style] ?? shade(skyColor, -0.5);
      scene.background = new THREE.Color(tinted(horizon));
      scene.fog = lookFog(tinted(horizon), 1.1, 3.2);
      // Pictures for the floor and the sky (a world's look drawn from the kid's picture).
      const shown = backgroundPictures(layers, (slot) => pictures.has(slot), true);
      const floorPicture = shown.floor ? pictures.get(shown.floor) : undefined;
      const around = layoutNow();
      // Grass with a path across it: the ground's picture is the path's.
      const grassy = around?.land ? grassFloor(sw, sh) : null;
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(sw * UNIT, sh * UNIT),
        new THREE.MeshStandardMaterial({
          color: around && !grassy ? PICTURE_FLOOR : '#ffffff',
          roughness: style === 'ice' || style === 'water' ? 0.35 : 0.95,
          metalness: style === 'metal' ? 0.25 : 0,
          map: grassy
            ? grassy
            : floorPicture
              ? tiled(floorPicture, sw, sh)
              : film && style === 'grass'
                ? grassFloor(sw, sh)
                : floorTexture(style, skyColor, first?.slot ?? 'floor', sw, sh),
        }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set((sw * UNIT) / 2, 0, (sh * UNIT) / 2);
      floor.receiveShadow = true;
      // A shaped ground replaces the flat floor and its walls: its own edges and slopes stop
      // the hero.
      const shape = session.world.scene.ground;
      if (shape) addLand(shape, sw, sh, floorPicture ?? floor.material.map);
      else {
        backdrop.add(floor);
        if (around)
          backdrop.add(
            drawSurround({
              layout: around,
              size: { width: sw, height: sh },
              name: `${manifest.title}:${session.world.scene.id}`,
              land: grassy ?? floorPicture ?? floor.material.map,
              shade: grassy ? '#ffffff' : PICTURE_FLOOR,
              repeat: grassy ? GRASS_REPEAT : PICTURE_REPEAT,
              ground: floorPicture ?? null,
              groundRepeat: PICTURE_REPEAT,
              model: (slot) => models.get(slot)?.root,
            }),
          );
        else addWalls(sw, sh, wallColor(style, skyColor));
      }
      // A land model is the whole world (an island): no endless ground around it.
      const ownLand = shape !== undefined && models.has(shape.slot);
      // A later layer with a picture is the sky and far scenery all around the play area; the
      // haze toward it is the color along its bottom, where it meets the ground.
      if (shown.sky) {
        const sky = pictures.get(shown.sky)!;
        const haze = tinted(pictureBottom(sky) ?? horizon);
        // The light takes the world's colors: the sky's from the top of its picture, the
        // bounce from the ground's picture (half way, so models keep their own colors).
        const skyLight = pictureEdge(sky, 'top');
        if (skyLight) skyFill.color.lerp(new THREE.Color(skyLight), 0.5);
        const groundLight = floorPicture && pictureEdge(floorPicture, 'bottom');
        if (groundLight) skyFill.groundColor.lerp(new THREE.Color(groundLight), 0.5);
        scene.background = new THREE.Color(haze);
        scene.fog = around
          ? new THREE.Fog(haze, distance * PICTURE_HAZE.near, distance * PICTURE_HAZE.far)
          : new THREE.Fog(haze, distance * 1.1, distance * 3.2);
        // Endless ground: a sky ring the size of what can be seen, kept around the hero.
        const view = shape?.endless ? ENDLESS_VIEW : undefined;
        addPanorama(view ?? sw, view ?? sh, sky, floorPicture, skyColor, !ownLand && !around);
      } else if (!ownLand) addHorizon(sw, sh, style, skyColor);
      return;
    }
    scene.background = new THREE.Color(tinted(askedSky ?? skyColor));
    scene.fog = lookFog(tinted(askedHorizon ?? skyColor), 1.2, 3.5);
    addGroundFill(sw, sh);
    // A picture for the first layer is a far painting behind the level (a world's backdrop
    // drawn from the kid's picture): it fills the view and drifts slower than the level.
    const { painting: far } = backgroundPictures(layers, (slot) => pictures.has(slot), false);
    if (far) {
      addPainting(pictures.get(far.slot)!, far.parallax);
      // The hand-made rows (trees, towers, palms) stand between the level and the painting.
      addBackdrop(sw, sh, true);
      return;
    }
    // Each extra layer is a row of rolling hills far behind the play area: perspective moves
    // them slower than the level (parallax) and the haze softens them.
    layers.slice(1).forEach((layer, i) => {
      const color = placeholderFor(layer.slot, manifest.assets[layer.slot]!).color;
      const material = new THREE.MeshStandardMaterial({ color, roughness: 1 });
      const z = -55 - i * 30;
      const ground = -sh * UNIT;
      for (let n = 0, x = -60; x < sw * UNIT + 60; n++) {
        const r = 7 + ((n * 7) % 5) * 1.5;
        const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12), material);
        hill.scale.y = 0.55; // Rolling hills, not balls.
        hill.position.set(x, ground - r * 0.1, z);
        backdrop.add(hill);
        x += r * 1.5;
      }
    });
    addBackdrop(sw, sh);
  };

  const drawn = new Map<number, Drawn>();
  // Sounds, music and sparkle bursts from world events (output only).
  const sounds = new Sounds(options.slots);
  loading.push(sounds.load());
  const sparkGeometry = new THREE.SphereGeometry(0.09, 8, 6);
  const sparkMaterials = new Map<string, THREE.MeshBasicMaterial>();
  const sparks: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
  const sparkles = new THREE.Group();
  scene.add(sparkles);
  const burst = (x: number, y: number, color: string) => {
    let material = sparkMaterials.get(color);
    if (!material) {
      material = new THREE.MeshBasicMaterial({ color, transparent: true });
      sparkMaterials.set(color, material);
    }
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const speed = 2.5 + (i % 3) * 1.2;
      const mesh = new THREE.Mesh(sparkGeometry, material);
      if (ground) mesh.position.set(x * UNIT, 0.6 + liftOf({ x, y }) * UNIT, y * UNIT);
      else mesh.position.set(x * UNIT, -y * UNIT, 0.6);
      sparkles.add(mesh);
      sparks.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        vz: (i % 2 ? 1 : -1) * 1.5,
        life: 0.45,
      });
    }
  };
  const playEvents = () => {
    const events = session.world.drainEvents();
    for (const b of events.bursts) burst(b.x, b.y, b.color);
    // The same sound many times in one frame plays once.
    for (const slot of new Set(events.sounds)) sounds.play(slot);
    if (events.music !== undefined) sounds.playMusic(events.music);
  };
  const updateSparks = (seconds: number) => {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const spark = sparks[i]!;
      spark.life -= seconds;
      if (spark.life <= 0) {
        sparkles.remove(spark.mesh);
        sparks.splice(i, 1);
        continue;
      }
      spark.mesh.position.x += spark.vx * seconds;
      spark.mesh.position.y += spark.vy * seconds;
      spark.mesh.position.z += spark.vz * seconds;
      spark.mesh.scale.setScalar(spark.life / 0.45);
    }
  };

  const entities = new THREE.Group();
  scene.add(entities);
  let shownScene = -1;
  let shownGeneration = -1;

  const entityColor = (entity: string) => {
    const asset = manifest.entities[entity]?.asset;
    const def = asset === undefined ? undefined : manifest.assets[asset];
    return asset !== undefined && def && isImageSlot(def)
      ? placeholderFor(asset, def).color
      : undefined;
  };

  let frameSeconds = 0;
  /** Seconds the view has drawn (collectibles bob and spin by it; the game never reads it). */
  let drawSeconds = 0;
  const sync = () => {
    const world = session.world;
    if (shownGeneration !== session.generation) {
      shownGeneration = session.generation;
      entities.clear();
      drawn.clear();
      shownScene = -1;
    }
    if (shownScene !== world.sceneIndex) {
      shownScene = world.sceneIndex;
      showBackground();
    }
    // Camera: centered on the world camera's view, a little above, looking slightly down.
    const cx = (world.camera.x + width / 2) * UNIT;
    const cy = -(world.camera.y + height / 2) * UNIT;
    if (above) {
      // From above and in front, looking down at the middle of the view.
      const cz = -cy;
      camera.position.set(
        cx,
        distance * Math.sin(ABOVE_ANGLE),
        cz + distance * Math.cos(ABOVE_ANGLE),
      );
      camera.lookAt(cx, 0, cz);
      placeSun(cx, 0, cz);
    } else if (ground) {
      // Behind the hero, low and close, looking ahead (see CHASE_ANGLE). Without a hero,
      // behind the middle of the view.
      const hero = world.player;
      const hx = hero ? hero.x * UNIT : cx;
      const hz = hero ? hero.y * UNIT : -cy;
      // On a shaped ground the camera rises and falls with the hero.
      const hy = hero ? liftOf(hero) * UNIT : 0;
      const back = distance * CHASE_DISTANCE;
      // A lower camera (looking across the land to the sky) was tried for made worlds: it hid
      // the land's shape behind near things and matched the picture less (2026-11-24).
      const pictured = layoutNow() !== undefined;
      const angle = pictured ? PICTURE_ANGLE : CHASE_ANGLE;
      const ahead = height * UNIT * (pictured ? PICTURE_LOOK_AHEAD : CHASE_LOOK_AHEAD);
      camera.position.set(hx, hy + back * Math.sin(angle), hz + back * Math.cos(angle));
      // Near the far edge, look at the edge rather than past it, so the field fills the screen
      // instead of empty sky; on a land model the sky beyond is part of the world.
      const shape = world.scene.ground;
      const onLand = shape !== undefined && models.has(shape.slot);
      camera.lookAt(hx, hy, onLand || pictured ? hz - ahead : Math.max(hz - ahead, ahead * 0.25));
      // The sky picture's horizon at the camera's eye height (the ring's middle is the picture's
      // bottom edge).
      if (skyRing) skyRing.mesh.position.y = camera.position.y - SKY_HORIZON * skyRing.tall;
      // Endless ground: the chunks around the hero, and the sky ring kept around it.
      if (endless && hero) {
        keepEndlessAround(hero.x, hero.y);
        if (skyRing) skyRing.mesh.position.set(hx, skyRing.mesh.position.y, hz);
      }
      placeSun(hx, hy, hz);
      if (hero && heroRing) {
        heroRing.visible = true;
        // (Over a path or shallow water the hero stands on: `flatPatch`.)
        heroRing.position.set(hero.x * UNIT, hy + 0.06, hero.y * UNIT);
        heroRing.scale.setScalar(Math.max(hero.width, hero.height) * UNIT * 0.75);
      }
    } else {
      // Side-on: the world camera's view, framed closer when the level leaves the top empty.
      const hero = world.player;
      framing = frameView(world.camera, { width, height }, frameShare, hero ?? null, {
        height: world.sceneSize.height,
        band: world.groundBand,
      });
      const fx = framing.centerX * UNIT;
      const fy = -framing.centerY * UNIT;
      camera.position.set(fx, fy + height * UNIT * TILT * framing.scale, distance * framing.scale);
      camera.lookAt(fx, fy, 0);
      placeSun(fx, fy, 0);
    }

    const alive = new Set<number>();
    for (const entity of world.liveEntities) {
      const template = manifest.entities[entity.entity];
      if (template?.asset === undefined) continue; // Invisible, e.g. a spawner.
      alive.add(entity.id);
      let d = drawn.get(entity.id);
      if (d?.waitingForModel && models.has(d.slot)) {
        entities.remove(d.object);
        d = undefined;
      }
      if (!d) {
        d = make(template.asset);
        drawn.set(entity.id, d);
        entities.add(d.object);
      }
      const kind = manifest.assets[template.asset]!.kind;
      const depth = depthFor(kind, entity.width, entity.height);
      // Ground models overlap a little so neighboring blocks read as one strip of ground.
      const overlap = kind === 'terrain' && !d.waitingForModel && models.has(d.slot) ? 1.14 : 1;
      if ((d.person || d.rigged || d.moves) && models.has(d.slot)) {
        // Rigged models keep their own proportions, feet on the box's bottom (or on the floor),
        // as tall as the box (in 3D games characters' boxes are bigger: runtime/drawn-size.ts).
        const tall = riggedHeight(entity, ground);
        if (ground)
          d.object.position.set(
            entity.x * UNIT,
            (tall / 2 + liftOf(entity)) * UNIT,
            entity.y * UNIT,
          );
        else
          d.object.position.set(
            entity.x * UNIT,
            (-(entity.y + entity.height / 2) + tall / 2) * UNIT,
            0,
          );
        d.object.scale.setScalar(tall * UNIT);
      } else if (ground) {
        // On the floor: the 2D footprint lies flat and the height stands up. Drawn exactly the
        // box: what you see is what collides.
        // A solid thing sits on the lowest ground under it, where the hero collides with it.
        // Water and paths are low patches on the ground (on a slope, from the lowest ground under
        // them up to just over the highest, so the slope never hides them). One with a model (a
        // made "mud puddle") fills its box and is as low as the model is, but stays as thin as a
        // patch where the hero walks over it, so its feet never sink in.
        const solid = template.behaviors.some((b) => b.type === 'solid');
        const thin = flatPatch(template.asset, kind);
        const flatModel = thin === undefined ? undefined : models.get(d.slot);
        const patch =
          thin !== undefined && flatModel && (solid || kind === 'hazard')
            ? flatModelHeight(flatModel.size, entity.width, entity.height, thin)
            : thin;
        const shape = session.world.scene.ground;
        const footprint = { ...entity, depth: entity.height };
        const base =
          shape && (patch !== undefined || solid)
            ? footprintBase(shape, session.world.sceneSize, footprint)
            : liftOf(entity);
        const tall =
          patch === undefined
            ? standingHeight(kind, entity.width, entity.height)
            : patch + (shape ? footprintTop(shape, session.world.sceneSize, footprint) - base : 0);
        d.object.position.set(entity.x * UNIT, (tall / 2 + base) * UNIT, entity.y * UNIT);
        if (flatModel)
          d.object.scale.set(
            (entity.width * UNIT) / Math.max(flatModel.size.x, 1e-6),
            (tall * UNIT) / Math.max(flatModel.size.y, 1e-6),
            (entity.height * UNIT) / Math.max(flatModel.size.z, 1e-6),
          );
        else
          d.object.scale.set(
            entity.width * UNIT * overlap,
            tall * UNIT,
            entity.height * UNIT * overlap,
          );
      } else {
        // Drawn exactly the box: what you see is what collides. A jump-through platform is a
        // thin ledge along its top (you land on its top and jump up through it), never a block.
        const tall = ledge(template) ? ledgeThickness(entity.height) : entity.height;
        d.object.position.set(entity.x * UNIT, (-entity.y + (entity.height - tall) / 2) * UNIT, 0);
        d.object.scale.set(entity.width * UNIT * overlap, tall * UNIT, depth * UNIT);
      }
      if (d.mixer && d.clips) {
        // On the floor nothing jumps: walk or run by speed.
        const name = ground
          ? clipFor(Math.hypot(entity.vx, entity.vy), 0, new Set(d.clips.keys()))
          : clipFor(entity.vx, entity.vy, new Set(d.clips.keys()));
        if (name && name !== d.playing) {
          const next = d.mixer.clipAction(d.clips.get(name)!);
          const previous = d.playing ? d.mixer.clipAction(d.clips.get(d.playing)!) : undefined;
          next.reset().play();
          if (previous) next.crossFadeFrom(previous, 0.15, false);
          d.playing = name;
        }
        d.mixer.update(frameSeconds);
      }
      if (d.moves) {
        const { motion, feet } = d.moves;
        const pose = motionPose(motion, world.time, entity.id, entity, ground);
        feet.position.y = -0.5 + pose.lift;
        feet.rotation.set(pose.pitch, pose.yaw, pose.roll);
        const side = 1 / Math.sqrt(pose.stretch);
        feet.scale.set(side, pose.stretch, side);
      }
      // Models of things that move turn to face where they're going (shapes stay face-on).
      if (kind !== 'terrain' && models.has(d.slot) && !d.waitingForModel) {
        const flat = models.get(d.slot)!.flat;
        const target = facingTurn(entity, d.object.rotation.y, { ground, flat });
        // Turn the short way round.
        const turn = Math.atan2(
          Math.sin(target - d.object.rotation.y),
          Math.cos(target - d.object.rotation.y),
        );
        d.object.rotation.y += turn * 0.2;
      }
      if (d.shine) {
        const t = drawSeconds * SHINE_BOB_SPEED + entity.id * 1.3;
        d.object.position.y += shineBob(drawSeconds, entity.id, entity.height) * UNIT;
        if (d.shine.spins) d.shine.inner.rotation.y += frameSeconds * SHINE_SPIN;
        d.shine.glow.material.opacity = 0.5 + 0.15 * Math.sin(t * 1.3);
      }
    }
    for (const [id, d] of drawn) {
      if (!alive.has(id)) {
        entities.remove(d.object);
        drawn.delete(id);
      }
    }
    if (hud) {
      drawHud(hud, hudModel(world.getState(), manifest), {
        width,
        height,
        at: manifest.hud?.at ?? 'top',
        buttons: options.buttons,
        entityColor,
      });
    }
  };

  /**
   * The looks judge sees what kids see (benchmark/LOOKS-DROP.md). Without a GPU (QA's headless
   * browser) the game draws at half resolution with no shadows, glow or reflections, to keep it at
   * speed; one frame for the judge is drawn with all of them, as a phone with a GPU draws it.
   * Turns them on and returns how to turn them off again: nothing about the game changes, and the
   * frames after it are drawn exactly as before.
   */
  let fullGlow: ReturnType<typeof glowComposer>;
  let fullEnvironment: THREE.Texture | undefined;
  const refreshMaterials = () =>
    scene.traverse((object) => {
      const material = (object as Partial<THREE.Mesh>).material;
      for (const m of Array.isArray(material) ? material : material ? [material] : [])
        m.needsUpdate = true;
    });
  const asOnDevice = (): (() => void) => {
    const deviceLook = resolveLook(manifest.display, 'gpu');
    const before = {
      ratio: renderer.getPixelRatio(),
      shadows: renderer.shadowMap.enabled,
      shadowType: renderer.shadowMap.type,
      environment: scene.environment,
      environmentIntensity: scene.environmentIntensity,
      radius: sun.shadow.radius,
    };
    renderer.setPixelRatio(pixel ? PIXEL_RATIO : 1);
    renderer.shadowMap.enabled = deviceLook.effects.shadows;
    renderer.shadowMap.needsUpdate = true;
    if (film && deviceLook.effects.softShadows) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (!fullEnvironment) {
        const environment = new THREE.PMREMGenerator(renderer);
        fullEnvironment = environment.fromScene(new RoomEnvironment(), 0.04).texture;
        environment.dispose();
      }
      scene.environment = fullEnvironment;
      scene.environmentIntensity = 0.25;
      sun.shadow.radius = 4;
    }
    // Made once, at the full pixel ratio it keeps.
    if (film && fullGlow === undefined)
      fullGlow = glowComposer(renderer, scene, camera, deviceLook, width, height);
    refreshMaterials();
    return () => {
      renderer.setPixelRatio(before.ratio);
      renderer.shadowMap.enabled = before.shadows;
      renderer.shadowMap.type = before.shadowType;
      scene.environment = before.environment;
      scene.environmentIntensity = before.environmentIntensity;
      sun.shadow.radius = before.radius;
      refreshMaterials();
    };
  };

  let last: number | undefined;
  let frame = 0;
  const tick = (now: number) => {
    if (destroyed) return;
    const delta = last === undefined ? 0 : now - last;
    last = now;
    options.onFrame(delta);
    frameSeconds = Math.min(delta, 100) / 1000;
    drawSeconds += frameSeconds;
    playEvents();
    updateSparks(frameSeconds);
    sync();
    if (painting) {
      // Drift sideways slower than the level (parallax), so the far scenery feels far.
      const { parallax, across } = painting.userData;
      (painting.material as THREE.MeshBasicMaterial).map!.offset.x =
        (camera.position.x * parallax) / across;
    }
    if (composer) composer.render();
    else renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  // Show the game (and start its clock) once the models are in.
  void Promise.all(loading).then(() => {
    if (destroyed) return;
    options.parent.appendChild(container);
    fit();
    sync();
    frame = requestAnimationFrame(tick);
  });

  return {
    inputCanvas: hudCanvas,
    mapPointer(p) {
      return frameShare === 1
        ? p
        : framedPointer(p, framing, session.world.camera, { width, height });
    },
    animations() {
      const names = new Map(session.world.liveEntities.map((e) => [e.id, e.entity]));
      return [...drawn]
        .map(([id, d]) => ({ id, entity: names.get(id), clip: d.playing ?? d.moves?.motion }))
        .filter((a): a is DrawnAnimation => a.entity !== undefined && a.clip !== undefined);
    },
    onScreen() {
      camera.updateMatrixWorld();
      const boxes: DrawnBox[] = [];
      for (const e of session.world.liveEntities) {
        const d = drawn.get(e.id);
        if (!d) continue;
        // Rigged models are scaled evenly (by height); the others to their box.
        const { position, scale } = d.object;
        const box = screenBox(position, { width: e.width * UNIT, height: scale.y }, camera, {
          width,
          height,
        });
        if (box) boxes.push({ id: e.id, entity: e.entity, ...box });
      }
      return boxes;
    },
    capture(captureOptions) {
      const full = captureOptions?.full === true && !options.sketch;
      const undo = full && noGpu ? asOnDevice() : undefined;
      try {
        if (full && (fullGlow ?? composer)) (fullGlow ?? composer)!.render();
        else renderer.render(scene, camera);
        const out = document.createElement('canvas');
        out.width = width;
        out.height = height;
        const ctx = out.getContext('2d');
        ctx?.drawImage(renderer.domElement, 0, 0, width, height);
        ctx?.drawImage(hudCanvas, 0, 0, width, height);
        return out.toDataURL('image/png');
      } finally {
        if (undo) {
          undo();
          // Leave the canvas showing the frame the game itself draws.
          if (composer) composer.render();
          else renderer.render(scene, camera);
        }
      }
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      globalThis.removeEventListener('resize', fit);
      sounds.destroy();
      renderer.dispose();
      container.remove();
    },
  };
}

/**
 * A model scaled to fit a 1 x 1 x 1 box and centered on the origin, so each entity can scale
 * it to its own size. Inside a group, so the entity's scale and turn apply around its center.
 */
/** How much bigger than its box an entity is drawn: models only (placeholders fill their box). */
/** How thick a jump-through platform is drawn, at most (world pixels). */
export const LEDGE_THICKNESS = 14;

/**
 * Where an upright box in the 3D world (its middle and size) shows on a screen of `view` pixels:
 * its middle and size there, or null when it is behind the camera.
 */
export function screenBox(
  middle: THREE.Vector3,
  size: { width: number; height: number },
  camera: THREE.Camera,
  view: { width: number; height: number },
): { x: number; y: number; width: number; height: number } | null {
  if (middle.clone().applyMatrix4(camera.matrixWorldInverse).z >= 0) return null;
  const at = (x: number, y: number) => {
    const p = new THREE.Vector3(middle.x + x, middle.y + y, middle.z).project(camera);
    return { x: ((p.x + 1) / 2) * view.width, y: ((1 - p.y) / 2) * view.height };
  };
  const top = at(0, size.height / 2);
  const bottom = at(0, -size.height / 2);
  const left = at(-size.width / 2, 0);
  const right = at(size.width / 2, 0);
  return {
    x: (left.x + right.x) / 2,
    y: (top.y + bottom.y) / 2,
    width: Math.abs(right.x - left.x),
    height: Math.abs(bottom.y - top.y),
  };
}

/** A jump-through platform (`solid` with `oneWay`): drawn as a thin ledge. */
export function ledge(template: {
  behaviors: readonly { type: string; oneWay?: boolean | undefined }[];
}) {
  return template.behaviors.some((b) => b.type === 'solid' && b.oneWay === true);
}

/** A ledge's drawn thickness for a platform box this tall. */
export function ledgeThickness(height: number): number {
  return Math.min(height, LEDGE_THICKNESS);
}

/**
 * How tall a rigged model is drawn (it keeps its own proportions): its box's height side-on,
 * its larger side on the floor of walk-around games.
 */
export function riggedHeight(box: { width: number; height: number }, ground: boolean): number {
  return ground ? Math.max(box.width, box.height) : box.height;
}

/**
 * A model that moves in code, in its own proportions inside the 1 x 1 x 1 box and standing on the
 * box's bottom: `feet` is where it touches the ground, so it leans, squashes and hops from there.
 */
export function onFeet(model: THREE.Object3D): { object: THREE.Object3D; feet: THREE.Object3D } {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const s = 1 / Math.max(size.x, size.y, size.z, 1e-6);
  const inner = new THREE.Group();
  inner.add(model);
  inner.scale.setScalar(s);
  inner.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  const feet = new THREE.Group();
  feet.position.y = -0.5;
  feet.add(inner);
  const object = new THREE.Group();
  object.add(feet);
  return { object, feet };
}

/** A rigged model much taller than it is deep: a person (not a roundish creature). */
function isPerson(model: THREE.Object3D, skinned: boolean): boolean {
  if (!skinned) return false;
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  return size.y > size.z * 2;
}

function normalized(model: THREE.Object3D, skinned = false): THREE.Object3D {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  // Rigged people come in a T-pose (arms out), so their height is what should fit.
  const s = 1 / Math.max(skinned ? size.y : Math.max(size.x, size.y), 1e-6);
  model.scale.setScalar(s);
  model.position.set(-center.x * s, -center.y * s, -center.z * s);
  // Keep depth proportional to width (a flat model stays flat), within the unit box.
  const group = new THREE.Group();
  group.add(model);
  return group;
}
