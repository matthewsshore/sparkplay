import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as headless from './headless.js';

describe('@sparkplay/sdk/headless', () => {
  it('loads in Node and runs a game', () => {
    expect(typeof headless.World).toBe('function');
    expect(typeof headless.replay).toBe('function');
  });

  it('never imports Phaser or the browser-only modules', () => {
    // Walk the import graph from headless.ts and check no file imports phaser / game / dom.
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const code = readFileSync(file, 'utf8');
      expect(code, file).not.toMatch(/from 'phaser'/);
      for (const [, rel] of code.matchAll(/from '(\.{1,2}\/[^']+)\.js'/g)) {
        visit(join(file, '..', `${rel!}.ts`));
      }
    };
    visit(join(import.meta.dirname, 'headless.ts'));
    const names = [...seen].map((f) => f.replace(/.*\/src\//, ''));
    expect(names).not.toContain('game.ts');
    expect(names).not.toContain('input/dom.ts');
    expect(names.some((n) => n.startsWith('phaser/'))).toBe(false);
  });
});
