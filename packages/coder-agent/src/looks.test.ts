import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import { factNotes, LOOKS_BAR, looksFacts, looksFixRequestText, wantsLooksRetry } from './looks.js';
import { repoRoot } from './manual.js';

const walkAround = (): GameManifest =>
  GameManifestSchema.parse(
    JSON.parse(
      readFileSync(join(repoRoot, 'games/reference/cat-vs-broccoli/src/manifest.json'), 'utf8'),
    ),
  );
const gameWith = (pack: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), 'looks-'));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'asset-pack.json'), JSON.stringify(pack));
  return dir;
};

describe('looks', () => {
  it('counts the models and scenery the platform gave a game', () => {
    const manifest = { ...walkAround(), display: { view: '3d' as const } };
    manifest.assets.crate = { kind: 'terrain' };
    const facts = looksFacts(
      manifest,
      gameWith({ cat: 'models/a/cat.glb', crate: 'models/b/skip.glb', meow: 'sounds/x.m4a' }),
    );
    expect(facts.characters.withModel).toBe(1);
    expect(facts.characters.total).toBeGreaterThan(1);
    expect(facts).toMatchObject({ scenery: 1, theme: null, view: '3d' });
    expect(factNotes(manifest, facts)).toEqual([]);
    // A 3D walk-around game with no scenery gets a note.
    const bare = looksFacts(manifest, gameWith({}));
    expect(factNotes(manifest, bare)[0]).toMatch(/no scenery/);
    const flat = { ...manifest, display: { view: '2d' as const } };
    expect(factNotes(flat, looksFacts(flat, gameWith({})))).toEqual([]);
  });

  it('asks for a looks attempt below the bar, keeping everything that works', () => {
    expect(wantsLooksRetry({ score: LOOKS_BAR - 1, notes: [] })).toBe(true);
    expect(wantsLooksRetry({ score: LOOKS_BAR, notes: [] })).toBe(false);
    expect(wantsLooksRetry(undefined)).toBe(false);
    const text = looksFixRequestText({ score: 3, notes: ['Add crates.'] }, [
      'There is no scenery.',
    ]);
    expect(text).toContain('passed QA');
    expect(text).toContain('looks 3/10');
    expect(text).toContain('keep every rule');
    expect(text).toContain('- Add crates.\n- There is no scenery.');
  });
});
