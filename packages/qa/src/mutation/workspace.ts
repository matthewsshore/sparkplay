/** Copies of reference games next to the real ones (so they build and resolve the SDK), for tests and mutation testing. */
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const repo = join(import.meta.dirname, '..', '..', '..', '..');
// Works from src/ (tests) and dist/ (CLI): both are four levels below the repo root.
const copies: string[] = [];
let n = 0;

export function copyGame(name = 'dragon-star-dash'): string {
  // Same depth as real games, so tsconfig "extends" and node_modules links still resolve.
  const dir = join(repo, 'games', 'reference', `.qa-test-${name}-${process.pid}-${n++}`);
  copies.push(dir);
  cpSync(join(repo, 'games', 'reference', name), dir, {
    recursive: true,
    filter: (p) => !/node_modules|dist|\.qa/.test(p.slice(repo.length)),
  });
  cpSync(join(repo, 'games', 'reference', name, 'node_modules'), join(dir, 'node_modules'), {
    recursive: true,
    verbatimSymlinks: true,
  });
  return dir;
}

export function editFile(dir: string, file: string, change: (s: string) => string): void {
  writeFileSync(join(dir, file), change(readFileSync(join(dir, file), 'utf8')));
}

/** Removes every copy (call from afterAll). */
export function removeCopies(): void {
  for (const dir of copies.splice(0)) rmSync(dir, { recursive: true, force: true });
}
