/**
 * A shaped ground from a model of the land (TASKS 12): the heights the hero walks on, read from
 * the model with the same fit the 3D view draws it with (`groundFit` in the SDK). Rays are
 * cast straight down onto the model's triangles with Rapier at evenly spaced points across the
 * scene; where a ray misses (past the island's edge) there is no land. The result is a
 * `scene.ground` (`GroundSchema` in `@sparkplay/spec`) for a 3D walk-around game.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { groundFit, type SceneSize } from '@sparkplay/sdk/headless';
import type { Ground } from '@sparkplay/spec';

/** The most grid points across a ground (the schema allows 128). */
export const GROUND_COLUMNS = 48;

/** All the model's triangles, in its own units (node transforms applied). */
export async function landTriangles(
  file: string,
): Promise<{ vertices: Float32Array; indices: Uint32Array }> {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const document = await io.read(file);
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const scene of document.getRoot().listScenes())
    scene.traverse((node) => {
      const mesh = node.getMesh();
      if (!mesh) return;
      const m = node.getWorldMatrix();
      for (const primitive of mesh.listPrimitives()) {
        const position = primitive.getAttribute('POSITION');
        if (!position) continue;
        const base = vertices.length / 3;
        const p = [0, 0, 0];
        for (let i = 0; i < position.getCount(); i++) {
          position.getElement(i, p);
          const [x, y, z] = p as [number, number, number];
          vertices.push(
            m[0] * x + m[4] * y + m[8] * z + m[12],
            m[1] * x + m[5] * y + m[9] * z + m[13],
            m[2] * x + m[6] * y + m[10] * z + m[14],
          );
        }
        const index = primitive.getIndices();
        if (index)
          for (let i = 0; i < index.getCount(); i++) indices.push(base + index.getScalar(i));
        else for (let i = 0; i < position.getCount(); i++) indices.push(base + i);
      }
    });
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/**
 * Reads a ground from a land model for a scene of `size`: `columns` points across (and as many
 * rows as keep them square). `slot` is the terrain slot that will draw the model.
 */
export async function bakeGround(
  file: string,
  size: SceneSize,
  slot: string,
  columns = GROUND_COLUMNS,
): Promise<Ground> {
  const { vertices, indices } = await landTriangles(file);
  if (indices.length < 3) throw new Error(`The land model ${file} has no triangles.`);
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (let i = 0; i < vertices.length; i += 3) {
    min.x = Math.min(min.x, vertices[i]!);
    max.x = Math.max(max.x, vertices[i]!);
    min.y = Math.min(min.y, vertices[i + 1]!);
    max.y = Math.max(max.y, vertices[i + 1]!);
    min.z = Math.min(min.z, vertices[i + 2]!);
    max.z = Math.max(max.z, vertices[i + 2]!);
  }
  const fit = groundFit({ min, max }, size);
  const rows = Math.max(
    2,
    Math.min(128, Math.round(((columns - 1) * size.height) / size.width) + 1),
  );
  const R = await import('@dimforge/rapier3d-deterministic-compat');
  await R.init();
  const world = new R.World({ x: 0, y: 0, z: 0 });
  try {
    world.createCollider(R.ColliderDesc.trimesh(vertices, indices));
    world.step();
    const data: number[] = [];
    const top = max.y + 1;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < columns; c++) {
        const x = (c * size.width) / (columns - 1);
        const y = (r * size.height) / (rows - 1);
        const ray = new R.Ray(
          { x: (x - fit.offsetX) / fit.scale, y: top, z: (y - fit.offsetY) / fit.scale },
          { x: 0, y: -1, z: 0 },
        );
        const hit = world.castRay(ray, top - min.y + 1, true);
        data.push(
          hit
            ? Math.min(
                4000,
                Math.round(((top - hit.timeOfImpact) * fit.scale + fit.offsetHeight) * 10) / 10,
              )
            : -1,
        );
      }
    return { slot, heights: { columns, rows, data } };
  } finally {
    world.free();
  }
}
