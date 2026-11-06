/**
 * Placeholder shapes in 3D: the same shape and color a 2D game would draw, as a solid. Circles
 * become balls, rectangles become blocks, everything else (stars, triangles, ...) is the 2D
 * outline pushed out into a chunky solid with soft edges.
 */
import * as THREE from 'three';
import { shapePoints, type Placeholder } from '../assets/placeholders.js';

/** World pixels to 3D units: a 64-pixel tile is one unit. */
export const UNIT = 1 / 64;

/** How deep (toward the camera) an entity is, in world pixels. */
export function depthFor(kind: string, width: number, height: number): number {
  // Ground and platforms are chunky blocks; everything else is about as deep as it is wide.
  return kind === 'terrain' ? Math.max(width, height) * 2 : Math.min(width, height);
}

/** A unit-sized geometry (fits a 1 x 1 x 1 box) for a placeholder shape. */
export function shapeGeometry(shape: Placeholder['shape']): THREE.BufferGeometry {
  if (shape === 'circle') return new THREE.SphereGeometry(0.5, 24, 16);
  if (shape === 'rect') return roundedBox();
  const points = shapePoints(shape, 1, 1);
  const outline = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x - 0.5, 0.5 - p.y)));
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: 0.6,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  return fitUnitBox(geometry);
}

/** Centers a geometry and scales each axis so it exactly fills a 1 x 1 x 1 box. */
function fitUnitBox(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.center();
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new THREE.Vector3());
  geometry.scale(1 / (size.x || 1), 1 / (size.y || 1), 1 / (size.z || 1));
  return geometry;
}

/** A unit box with slightly rounded edges, so blocks catch the light like toy bricks. */
function roundedBox(): THREE.BufferGeometry {
  const r = 0.08;
  const s = new THREE.Shape();
  s.moveTo(-0.5 + r, -0.5);
  s.lineTo(0.5 - r, -0.5);
  s.quadraticCurveTo(0.5, -0.5, 0.5, -0.5 + r);
  s.lineTo(0.5, 0.5 - r);
  s.quadraticCurveTo(0.5, 0.5, 0.5 - r, 0.5);
  s.lineTo(-0.5 + r, 0.5);
  s.quadraticCurveTo(-0.5, 0.5, -0.5, 0.5 - r);
  s.lineTo(-0.5, -0.5 + r);
  s.quadraticCurveTo(-0.5, -0.5, -0.5 + r, -0.5);
  const geometry = new THREE.ExtrudeGeometry(s, {
    depth: 1 - 2 * r,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: 0,
    bevelSegments: 2,
  });
  return fitUnitBox(geometry);
}
