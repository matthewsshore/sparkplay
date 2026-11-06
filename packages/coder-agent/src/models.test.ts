import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { attachModels, loadCatalog, pickModels, withSpecView, wordsOf } from './models.js';

const reference = (game: string): GameManifest =>
  GameManifestSchema.parse(
    JSON.parse(readFileSync(join(repoRoot, 'games/reference', game, 'src/manifest.json'), 'utf8')),
  );
const catalog = loadCatalog();
const temps: string[] = [];
afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('3D model picks', () => {
  it('splits names into singular words', () => {
    expect(wordsOf('gold-coins')).toEqual(['gold', 'coin']);
    expect(wordsOf('Lava_Knight')).toEqual(['lava', 'knight']);
  });

  it('matches slots by kind and name, with different characters for hero and enemies', () => {
    expect(pickModels(reference('fox-forest'), catalog)).toEqual({
      fox: 'character-ooli',
      slime: 'character-oodi',
      coin: 'coin-gold',
      flag: 'flag',
      dirt: 'block-grass',
      branch: 'platform',
    });
  });

  it('falls back to defaults, and leaves things with no good model as placeholders', () => {
    const manifest = reference('fox-forest');
    manifest.assets = {
      knight: { kind: 'hero' },
      lava: { kind: 'hazard' },
      'gold-coin': { kind: 'collectible' },
      key: { kind: 'collectible' },
      stone: { kind: 'terrain' },
      sky: { kind: 'background' },
    };
    manifest.entities = {
      knight: { ...manifest.entities.fox!, asset: 'knight' },
      lava: { asset: 'lava', behaviors: [{ type: 'hazard' }] },
      coin: { asset: 'gold-coin', behaviors: [] },
      key: { asset: 'key', behaviors: [] },
      stone: { asset: 'stone', behaviors: [{ type: 'solid' }] },
    };
    expect(pickModels(manifest, catalog)).toEqual({
      knight: 'character-oobi',
      'gold-coin': 'coin-gold',
      key: 'key',
      stone: 'brick',
    });
  });

  it('every catalog model and shared file exists', () => {
    const pack = join(repoRoot, 'assets/packs/kenney-platformer-3d');
    for (const model of catalog.models)
      expect(existsSync(join(pack, 'models', `${model.id}.glb`)), model.id).toBe(true);
    for (const file of catalog.shared) expect(existsSync(join(pack, file)), file).toBe(true);
  });

  it('copies the picked models, their texture and the license into the game', () => {
    const dir = mkdtempSync(join(tmpdir(), 'models-'));
    temps.push(dir);
    const pack = attachModels(reference('fox-forest'), dir);
    expect(pack.coin).toBe('models/coin-gold.glb');
    expect(existsSync(join(dir, 'public/models/coin-gold.glb'))).toBe(true);
    expect(existsSync(join(dir, 'public/models/Textures/colormap.png'))).toBe(true);
    expect(existsSync(join(dir, 'public/models/License.txt'))).toBe(true);
  });

  it('draws the game the way the plan says', () => {
    const manifest = reference('fox-forest');
    const spec = { flavor: { view: { value: '3d', source: 'assumed', locked: false } } };
    const drawn = withSpecView(manifest, spec as Parameters<typeof withSpecView>[1]);
    expect(drawn.display).toMatchObject({ view: '3d', backgroundColor: '#1e3a2f' });
    expect(withSpecView(manifest, undefined)).toBe(manifest);
  });
});
