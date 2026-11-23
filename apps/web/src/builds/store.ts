/**
 * Where built games live. Locally: a folder per bundle key (`<key>/dist` and `<key>/source`).
 * Later: object storage + CDN on the separate game domain. Keys are generated here, never
 * taken from users.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import type { GameSource } from './builder';

export interface BundleStore {
  /** Copies a production build and its source in under `key`. */
  put(key: string, bundleDir: string, source: GameSource): void;
  /** Copies a built world (no game source) in under `key`. */
  putDist(key: string, bundleDir: string): void;
  /** The folder with the production build (local store only; a CDN URL later). */
  distDir(key: string): string;
  source(key: string): GameSource;
  has(key: string): boolean;
}

const KEY = /^[a-z0-9-]+(\/[a-z0-9-]+)*$/;

export function bundleKey(gameId: string, buildId: string): string {
  return `${gameId}/${buildId}`;
}

export function localBundleStore(root: string): BundleStore {
  const dir = (key: string) => {
    if (!KEY.test(key)) throw new Error(`Bad bundle key "${key}".`);
    const path = resolve(root, key);
    if (!path.startsWith(resolve(root) + sep)) throw new Error(`Bad bundle key "${key}".`);
    return path;
  };
  return {
    put(key, bundleDir, source) {
      const target = dir(key);
      if (!existsSync(join(bundleDir, 'index.html')))
        throw new Error(`The build in ${bundleDir} has no index.html.`);
      cpSync(bundleDir, join(target, 'dist'), { recursive: true });
      mkdirSync(join(target, 'source'), { recursive: true });
      writeFileSync(
        join(target, 'source', 'manifest.json'),
        `${JSON.stringify(source.manifest, null, 2)}\n`,
      );
      if (source.scripts !== undefined)
        writeFileSync(join(target, 'source', 'scripts.ts'), source.scripts);
    },
    putDist(key, bundleDir) {
      if (!existsSync(join(bundleDir, 'index.html')))
        throw new Error(`The build in ${bundleDir} has no index.html.`);
      cpSync(bundleDir, join(dir(key), 'dist'), { recursive: true });
    },
    distDir: (key) => join(dir(key), 'dist'),
    source(key) {
      const src = join(dir(key), 'source');
      const scripts = join(src, 'scripts.ts');
      return {
        manifest: JSON.parse(
          readFileSync(join(src, 'manifest.json'), 'utf8'),
        ) as GameSource['manifest'],
        ...(existsSync(scripts) && { scripts: readFileSync(scripts, 'utf8') }),
      };
    },
    has: (key) => existsSync(join(dir(key), 'dist', 'index.html')),
  };
}
