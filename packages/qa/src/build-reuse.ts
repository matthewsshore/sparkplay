/**
 * Reusing QA's production build (2026-12-17, roadmap C5: QA time). The static layer builds every
 * game for production to check its size and that the test API is gone; that is the same build the
 * app then makes to host the game. QA records which source it built (`build.source.json` beside
 * the build), so the app can copy it instead of building again, but only when the game's files
 * are still exactly the ones QA built.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Folders in a game that are not its source (builds, QA work, installed packages). */
const NOT_SOURCE = new Set(['node_modules', 'dist', 'dist-test', '.qa']);

/** A hash of every source file of a game (names and contents). */
export function sourceHash(gameDir: string): string {
  const hash = createHash('sha256');
  const walk = (dir: string) => {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    );
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!NOT_SOURCE.has(entry.name)) walk(path);
      } else if (entry.isFile()) {
        hash.update(`${relative(gameDir, path)}\0`);
        hash.update(readFileSync(path));
        hash.update('\0');
      }
    }
  };
  walk(gameDir);
  return hash.digest('hex');
}

/** The production build in a QA work folder, and the record of its source. */
export const qaBuildDir = (workDir: string) => join(workDir, 'build');
const recordFile = (workDir: string) => join(workDir, 'build.source.json');

/** Notes which source (`sourceHash`, taken before building) the build in `workDir` is of. */
export function recordBuild(workDir: string, source: string): void {
  writeFileSync(recordFile(workDir), `${JSON.stringify({ source })}\n`);
}

/** Drops the record, before a new build (a failed build must not look reusable). */
export function forgetBuild(workDir: string): void {
  rmSync(recordFile(workDir), { force: true });
}

/**
 * A QA production build of exactly the game in `gameDir` as it is now, from any of the QA work
 * folders given (the build loop's attempts), or undefined.
 */
export function reusableBuild(gameDir: string, workDirs: readonly string[]): string | undefined {
  if (!existsSync(gameDir)) return undefined;
  let hash: string | undefined;
  for (const workDir of workDirs) {
    const file = recordFile(workDir);
    const dir = qaBuildDir(workDir);
    if (!existsSync(file) || !existsSync(join(dir, 'index.html'))) continue;
    let source: unknown;
    try {
      source = (JSON.parse(readFileSync(file, 'utf8')) as { source?: unknown }).source;
    } catch {
      continue;
    }
    hash ??= sourceHash(gameDir);
    if (source === hash) return dir;
  }
  return undefined;
}
