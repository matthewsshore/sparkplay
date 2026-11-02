/** Every QA layer, in the order they run. Layers are added as they are built. */
import type { Layer } from './layer.js';
import { playLayer } from './play.js';
import { smokeLayer } from './smoke.js';
import { staticLayer } from './static.js';

export function allLayers(): Layer[] {
  return [staticLayer, smokeLayer, playLayer];
}
