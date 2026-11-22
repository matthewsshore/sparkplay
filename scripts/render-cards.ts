/**
 * `pnpm cards`: renders the 3D models on Pixel's guided cards (`packages/pixel/src/guided.ts`,
 * every `model:<pack>/<id>` picture) to small transparent PNGs in `apps/web/public/cards/`, so
 * the card shows the same hero or thing the game will. Headless Chromium and three.js; no image
 * model. Run again after changing the cards.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';

/** The bit of Playwright this script uses (it comes with the QA package, not the repo root). */
interface Tab {
  goto(url: string): Promise<unknown>;
  waitForFunction(fn: () => boolean): Promise<unknown>;
  evaluate<A, R>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R>;
}
interface Playwright {
  chromium: {
    launch(): Promise<{
      newPage(o: { viewport: { width: number; height: number } }): Promise<Tab>;
      close(): Promise<void>;
    }>;
  };
}
const { chromium } = createRequire(join(import.meta.dirname, '../packages/qa/package.json'))(
  'playwright',
) as Playwright;

const root = join(import.meta.dirname, '..');
const out = join(root, 'apps/web/public/cards');
const SIZE = 256;

const source = readFileSync(join(root, 'packages/pixel/src/guided.ts'), 'utf8');
/** Models that face away from the camera, turned around (radians). */
const TURN: Record<string, number> = {
  'kenney-space/astronaut-a': Math.PI,
  'kenney-space/craft-speeder-a': Math.PI / 2,
  'kenney-space/alien': Math.PI,
};
const pictures = [
  ...new Set(
    [...source.matchAll(/'model:([a-z0-9-]+)\/([a-z0-9-]+)'/g)].map((m) => `${m[1]}/${m[2]}`),
  ),
];

const TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.html': 'text/html',
};
const page = `<!doctype html><html><body style="margin:0">
<script type="importmap">{"imports":{"three":"/packages/sdk/node_modules/three/build/three.module.js","three/addons/":"/packages/sdk/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(${SIZE}, ${SIZE});
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
window.renderModel = async (url, turn) => {
  const gltf = await new GLTFLoader().loadAsync(url);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const model = gltf.scene;
  // Animated characters stand in their idle pose, not the T-pose they're stored in.
  const clip = gltf.animations.find((a) => /idle/i.test(a.name)) ?? gltf.animations[0];
  if (clip) {
    const mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(clip).play();
    mixer.update(0.4);
  }
  model.rotation.y = turn;
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  model.position.sub(center);
  scene.add(model);
  const radius = Math.max(size.x, size.y, size.z);
  const camera = new THREE.PerspectiveCamera(30, 1, radius / 100, radius * 100);
  // Three-quarter view from the front, a little above.
  camera.position.set(radius * 1.1, radius * 0.8, radius * 2.0);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
};
window.ready = true;
</script></body></html>`;

const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]!);
  if (path === '/') {
    res.writeHead(200, { 'content-type': 'text/html' }).end(page);
    return;
  }
  const file = normalize(join(root, path));
  if (!file.startsWith(root) || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res
    .writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    .end(readFileSync(file));
});
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = (server.address() as { port: number }).port;

mkdirSync(out, { recursive: true });
// Pictures of cards that are gone.
const keep = new Set(pictures.map((p) => `${p.replace('/', '--')}.png`));
for (const f of readdirSync(out)) if (f.endsWith('.png') && !keep.has(f)) unlinkSync(join(out, f));
const browser = await chromium.launch();
try {
  const tab = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
  await tab.goto(`http://127.0.0.1:${port}/`);
  await tab.waitForFunction(() => (globalThis as unknown as { ready?: boolean }).ready === true);
  for (const picture of pictures) {
    const [pack, id] = picture.split('/') as [string, string];
    const url = `/assets/packs/${pack}/models/${id}.glb`;
    const data = await tab.evaluate(
      ([u, t]) =>
        (
          globalThis as unknown as { renderModel: (u: string, t: number) => Promise<string> }
        ).renderModel(u, t),
      [url, TURN[picture] ?? 0] as const,
    );
    writeFileSync(join(out, `${pack}--${id}.png`), Buffer.from(data.split(',')[1] ?? '', 'base64'));
    console.log(`rendered ${picture}`);
  }
} finally {
  await browser.close();
  server.close();
}
