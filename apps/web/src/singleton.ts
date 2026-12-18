/**
 * One instance per server process. Next.js bundles pages, server actions and route handlers
 * separately, so module-level variables would give each its own copy (two databases on the same
 * folder, two build runners). These live on `globalThis` instead.
 */
const registry = globalThis as typeof globalThis & { __sparkplay?: Map<string, unknown> };

export function singleton<T>(name: string, create: () => T): T {
  registry.__sparkplay ??= new Map();
  if (!registry.__sparkplay.has(name)) registry.__sparkplay.set(name, create());
  return registry.__sparkplay.get(name) as T;
}

/** Forgets one, so the next `singleton` call makes it again (a database that failed to open). */
export function forgetSingleton(name: string): void {
  registry.__sparkplay?.delete(name);
}
