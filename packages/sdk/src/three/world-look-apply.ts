/**
 * Puts a resolved look (`world-look.ts`) on a three.js scene: the one place a world's light,
 * colors and glow are drawn, so the game, card pictures and judge screenshots all match. Each
 * effect is its own small piece here, switched on by the look.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { ResolvedLook } from './world-look.js';

const STUB = 'vec3 CustomToneMapping( vec3 color ) { return color; }';

/**
 * Filmic colors a little richer than drawn: ACES tone mapping, then the look's saturation. Set
 * on the renderer and (once per page) in three's shader code.
 */
export function useLookToneMapping(renderer: THREE.WebGLRenderer, look: ResolvedLook): void {
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  const saturation = look.saturation.toFixed(3);
  const custom = `vec3 CustomToneMapping( vec3 color ) { vec3 c = ACESFilmicToneMapping( color ); float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); return max( mix( vec3( l ), c, ${saturation} ), 0.0 ); }`;
  THREE.ShaderChunk.tonemapping_pars_fragment = chunk.includes(STUB)
    ? chunk.replace(STUB, custom)
    : chunk.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^\n]*\}/, custom);
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = look.exposure;
}

/** The soft fill in the shade (one fixed color, as Tyler's game) and the sun's color and strength. */
export function lightWithLook(
  look: ResolvedLook,
  fill: THREE.HemisphereLight,
  sun: THREE.DirectionalLight,
): void {
  fill.color.set(look.fill.color);
  fill.groundColor.set(look.fill.color).lerp(new THREE.Color(look.grass), 0.35);
  fill.intensity = look.fill.intensity;
  sun.color.set(look.sun.color);
  sun.intensity = look.sun.intensity;
}

/** Where the sun sits from what it lights: the recipe's height and side, `reach` away. */
export function sunOffset(look: ResolvedLook, reach: number): THREE.Vector3 {
  const elevation = THREE.MathUtils.degToRad(look.sun.elevation);
  const azimuth = THREE.MathUtils.degToRad(look.sun.azimuth);
  return new THREE.Vector3(
    Math.cos(elevation) * Math.sin(azimuth) * reach,
    Math.sin(elevation) * reach,
    Math.cos(elevation) * Math.cos(azimuth) * reach,
  );
}

/**
 * Bright things bloom a little (lamps, crystals, stars, the sun on water): the scene drawn
 * through a glow pass. Only where the device can afford it.
 */
export function glowComposer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  look: ResolvedLook,
  width: number,
  height: number,
): EffectComposer | undefined {
  if (!look.effects.bloom) return undefined;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(
    new UnrealBloomPass(new THREE.Vector2(width, height), look.glow * 0.55, 0.4, 0.82),
  );
  composer.addPass(new OutputPass());
  composer.setSize(width, height);
  return composer;
}

/** Makes a model's materials shine with their own color (a glowing slot: lamps, windows). */
export function makeGlow(root: THREE.Object3D, strength: number): void {
  const glow = (m: THREE.Material): THREE.Material => {
    const material = m.clone() as THREE.MeshStandardMaterial;
    if (!('emissive' in material)) return material;
    material.emissive = material.color.clone();
    if (material.map) material.emissiveMap = material.map;
    material.emissiveIntensity = strength;
    return material;
  };
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(glow) : glow(mesh.material);
  });
}

/**
 * Painted grass for a floor drawn without a picture (Tyler's ground: soft lighter and darker
 * patches and a fine mottle), as a repeating canvas texture in the look's grass color.
 */
export function paintedGrass(
  look: ResolvedLook,
  /** Exactly the look's color, with softer patches (without it, darker and richer). */
  exact = false,
  size = 256,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const image = context.createImageData(size, size);
  const base = new THREE.Color(look.grass);
  const light = base.clone().offsetHSL(0.02, 0.05, exact ? 0.03 : 0.08);
  const dark = base.clone().offsetHSL(-0.01, 0, exact ? -0.03 : -0.08);
  // Seeded value noise that wraps at the edges, so the tile repeats without seams.
  const cells = 8;
  const value = (x: number, y: number) => {
    const h =
      Math.sin((((x % cells) + cells) % cells) * 127.1 + (((y % cells) + cells) % cells) * 311.7) *
      43758.5453;
    return h - Math.floor(h);
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const noise = (u: number, v: number) => {
    const x = Math.floor(u);
    const y = Math.floor(v);
    const fx = smooth(u - x);
    const fy = smooth(v - y);
    const top = value(x, y) * (1 - fx) + value(x + 1, y) * fx;
    const bottom = value(x, y + 1) * (1 - fx) + value(x + 1, y + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
  const color = new THREE.Color();
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells;
      const v = (y / size) * cells;
      const patches = noise(u, v) * 0.65 + noise(u * 2, v * 2) * 0.35;
      color.copy(dark).lerp(base, Math.min(1, Math.max(0, (patches - 0.25) * 4)));
      if (patches > 0.6) color.lerp(light, Math.min(1, (patches - 0.6) * 4));
      if (exact) color.convertLinearToSRGB();
      const mottle = 1 + (value(x * 7, y * 13) - 0.5) * 0.08;
      const i = (y * size + x) * 4;
      image.data[i] = Math.min(255, color.r * 255 * mottle);
      image.data[i + 1] = Math.min(255, color.g * 255 * mottle);
      image.data[i + 2] = Math.min(255, color.b * 255 * mottle);
      image.data[i + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
