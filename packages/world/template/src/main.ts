import { startWorld, type ArtMap } from '@sparkplay/world';
import { validateWorld } from '@sparkplay/spec';

const [world, art] = await Promise.all([
  fetch('world.json').then((r) => r.json() as Promise<unknown>),
  fetch('art.json').then((r) => r.json() as Promise<ArtMap>),
]);
const result = validateWorld(world);
if (!result.ok) throw new Error(`This world doesn't fit the format: ${result.errors.join('; ')}`);
document.title = result.value.title;
await startWorld(document.getElementById('world')!, result.value, art, {
  testApi: import.meta.env.MODE === 'test',
});
