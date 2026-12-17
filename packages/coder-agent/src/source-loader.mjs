/**
 * Lets the build worker run from TypeScript source (tests run the packages from source; the
 * web app and CLIs run the built `dist`). Node strips the types itself; this only maps the
 * source's `./x.js` imports to the `./x.ts` files next to them. Used with `--import`.
 */
import { existsSync } from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';

export async function resolve(specifier, context, next) {
  if (
    specifier.startsWith('.') &&
    specifier.endsWith('.js') &&
    context.parentURL?.endsWith('.ts')
  ) {
    const ts = new URL(specifier.replace(/\.js$/, '.ts'), context.parentURL);
    if (existsSync(fileURLToPath(ts))) return next(ts.href, context);
  }
  return next(specifier, context);
}

// Imported with --import (main thread): register this file as the hooks module, which Node
// loads again on its own hooks thread.
if (isMainThread) register(import.meta.url);
