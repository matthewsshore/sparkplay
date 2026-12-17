/**
 * Serves built games: /bundles/<game id>/<build id>/<file>. Bundles are immutable, addressed
 * by unguessable ids, and always sandboxed (CSP `sandbox allow-scripts`, so even opened
 * directly a game gets an opaque origin). Games load their own files cross-origin from that
 * opaque origin, so files allow any origin to read them. Production moves this to a CDN on a
 * separate domain.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { getBundleStore } from '@/builds';
import { bundleHeaders } from '@/builds/serve';
import { bundleSources, pinConnectSrc } from '@sparkplay/spec';

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json',
  glb: 'model/gltf-binary',
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  woff2: 'font/woff2',
};
const SEGMENT = /^[A-Za-z0-9._-]+$/;
const ID = /^[0-9a-f-]{36}$/i;

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const [gameId, buildId, ...rest] = path;
  const notFound = () => new Response('Not found', { status: 404 });
  if (!gameId || !buildId || !ID.test(gameId) || !ID.test(buildId) || rest.length === 0)
    return notFound();
  if (rest.some((s) => !SEGMENT.test(s) || s === '..' || s === '.')) return notFound();
  const store = getBundleStore();
  const key = `${gameId}/${buildId}`;
  if (!store.has(key)) return notFound();
  const root = store.distDir(key);
  const file = resolve(join(root, ...rest));
  if (!file.startsWith(resolve(root) + sep) || !existsSync(file) || !statSync(file).isFile())
    return notFound();
  const ext = file.split('.').pop()!.toLowerCase();
  const headers = bundleHeaders(TYPES[ext] ?? 'application/octet-stream');
  if (ext !== 'html') return new Response(readFileSync(file), { headers });
  // Safari: the page's connect-src pinned to this build's folder (packages/spec bundle-csp.ts).
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host'))
    ?.split(',')[0]
    ?.trim();
  const sources = bundleSources(host, `/bundles/${gameId}/${buildId}/`);
  return new Response(pinConnectSrc(readFileSync(file, 'utf8'), sources), { headers });
}
