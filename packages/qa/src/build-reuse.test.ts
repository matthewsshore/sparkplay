import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { forgetBuild, recordBuild, reusableBuild, sourceHash } from './build-reuse.js';

const tmp = mkdtempSync(join(tmpdir(), 'spark-reuse-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

function game(name: string): string {
  const dir = join(tmp, name);
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'index.html'), '<canvas></canvas>');
  writeFileSync(join(dir, 'src', 'main.ts'), 'createGame();');
  return dir;
}

/** A QA work folder holding a production build of `gameDir` as it is now. */
function built(gameDir: string, name: string): string {
  const workDir = join(tmp, name);
  mkdirSync(join(workDir, 'build'), { recursive: true });
  writeFileSync(join(workDir, 'build', 'index.html'), 'built');
  recordBuild(workDir, sourceHash(gameDir));
  return workDir;
}

describe('reusing QA production build', () => {
  it('hashes a game by its source, not its builds or QA work', () => {
    const dir = game('a');
    const hash = sourceHash(dir);
    mkdirSync(join(dir, 'dist'));
    writeFileSync(join(dir, 'dist', 'x.js'), 'built');
    mkdirSync(join(dir, '.qa'));
    writeFileSync(join(dir, '.qa', 'report.json'), '{}');
    expect(sourceHash(dir)).toBe(hash);
    writeFileSync(join(dir, 'src', 'main.ts'), 'createGame(); // changed');
    expect(sourceHash(dir)).not.toBe(hash);
    writeFileSync(join(dir, 'src', 'main.ts'), 'createGame();');
    writeFileSync(join(dir, 'src', 'extra.ts'), '');
    expect(sourceHash(dir)).not.toBe(hash);
  });

  it('finds the build of the game as it is now, among several attempts', () => {
    const dir = game('b');
    const first = built(dir, 'b-attempt-1');
    writeFileSync(join(dir, 'src', 'main.ts'), 'createGame({ fixed: true });');
    const second = built(dir, 'b-attempt-2');
    expect(reusableBuild(dir, [first, second])).toBe(join(second, 'build'));
    expect(reusableBuild(dir, [first])).toBeUndefined();
    expect(reusableBuild(dir, [join(tmp, 'missing')])).toBeUndefined();
  });

  it('never reuses a build whose record was dropped (a new build that failed)', () => {
    const dir = game('c');
    const workDir = built(dir, 'c-attempt-1');
    forgetBuild(workDir);
    expect(reusableBuild(dir, [workDir])).toBeUndefined();
  });
});
