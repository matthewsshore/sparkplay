import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { kitColor, naturalColors } from './kit-colors.js';

const channels = (c: THREE.Color) => {
  const hex = c.getHex();
  return { r: hex >> 16, g: (hex >> 8) & 255, b: hex & 255 };
};

describe('natural colors for the nature kit', () => {
  it('leaves are green (never mint) whatever the ground is: grass, snow, sand, a pink world', () => {
    for (const grass of ['#5fa84a', '#7e7d43', '#b1b4d3', '#c2a86d', '#ff88cc'])
      for (const name of ['leafsGreen', 'leafsDark', 'grass']) {
        const { r, g, b } = channels(kitColor(name, grass)!);
        expect(g).toBeGreaterThan(r + 10);
        expect(g).toBeGreaterThan(b + 40);
      }
  });

  it("leaves lean toward the world's own green, and only toward a green", () => {
    const olive = kitColor('leafsGreen', '#7e7d43')!;
    const snow = kitColor('leafsGreen', '#b1b4d3')!;
    const sand = kitColor('leafsGreen', '#c2a86d')!;
    expect(olive.getHex()).not.toBe(snow.getHex());
    expect(sand.getHex()).toBe(snow.getHex());
  });

  it("changes only the nature kit's leaves and bark", () => {
    const tree = () => {
      const make = (name: string) =>
        new THREE.Mesh(
          new THREE.BoxGeometry(),
          new THREE.MeshStandardMaterial({ name, color: '#aaeedd', metalness: 1 }),
        );
      const root = new THREE.Group();
      root.add(make('leafsGreen'), make('stone'));
      return root;
    };
    const material = (root: THREE.Group, i: number) =>
      (root.children[i] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    const kit = tree();
    naturalColors(kit, 'models/kenney-nature/tree-default.glb', '#5fa84a');
    expect(material(kit, 0).color.getHexString()).not.toBe('aaeedd');
    expect(material(kit, 0).metalness).toBe(0);
    expect(material(kit, 1).color.getHexString()).toBe('aaeedd');
    const made = tree();
    naturalColors(made, 'models/made/tree.glb', '#5fa84a');
    expect(material(made, 0).color.getHexString()).toBe('aaeedd');
  });
});
