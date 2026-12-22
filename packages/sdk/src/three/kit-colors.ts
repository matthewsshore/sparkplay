/**
 * Natural colors for the Kenney nature kit's trees and plants. The kit's leaves are a teal saved
 * as if it were linear light, on materials marked as metal: under our lights (and the sky they
 * reflect) every tree and bush came out pale mint, like ice (the 2026-12-21 looks benchmark: "read
 * as ice, not a leafy jungle"). Here leaves become a leafy green that leans toward the world's
 * own grass, and bark a warm brown. Drawing only: the kit's files stay as they came.
 */
import * as THREE from 'three';

/** The kit whose materials need it, as it appears in a model's address. */
const NATURE_KIT = 'kenney-nature/';

/** The kit's leaf materials: their green in a day world. */
const LEAVES: Readonly<Record<string, string>> = {
  leafsGreen: '#4c9a3f',
  leafsDark: '#33783a',
  grass: '#63ab45',
};

const BARK: Readonly<Record<string, string>> = {
  woodBark: '#94653f',
  woodBarkDark: '#7a5136',
};

/** How far leaves go toward the world's grass color, when that is a green. */
const TOWARD_GRASS = 0.3;

/** A grass between yellow-green and blue-green; sand, snow, metal and pink grass are not. */
function isGreen(color: THREE.Color): boolean {
  const { h, s } = color.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  const hue = h * 360;
  return hue >= 50 && hue <= 170 && s >= 0.2;
}

/** The natural color of one of the kit's materials in a world with this grass, if it has one. */
export function kitColor(material: string, grass: string): THREE.Color | undefined {
  const bark = BARK[material];
  if (bark) return new THREE.Color(bark);
  const leaf = LEAVES[material];
  if (!leaf) return undefined;
  const color = new THREE.Color(leaf);
  const ground = new THREE.Color(grass);
  return isGreen(ground) ? color.lerp(ground, TOWARD_GRASS) : color;
}

/** Gives a loaded model its natural colors, if it is one of the nature kit's (`url`). */
export function naturalColors(root: THREE.Object3D, url: string, grass: string): void {
  if (!url.includes(NATURE_KIT)) return;
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const color = kitColor(m.name, grass);
      if (!color || !(m instanceof THREE.MeshStandardMaterial)) continue;
      m.color.copy(color);
      m.metalness = 0;
    }
  });
}
