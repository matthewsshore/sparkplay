import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BACKGROUND_COLOR,
  DEFAULT_GAME_HEIGHT,
  DEFAULT_GAME_WIDTH,
  resolveGameOptions,
} from './config.js';
import { ManifestError } from './runtime/manifest.js';
import { minimalManifest } from './runtime/test-manifests.js';

describe('resolveGameOptions', () => {
  it('fills in display defaults from the manifest', () => {
    const resolved = resolveGameOptions({ parent: 'game', manifest: minimalManifest(), seed: 7 });
    expect(resolved).toMatchObject({
      parent: 'game',
      seed: 7,
      width: DEFAULT_GAME_WIDTH,
      height: DEFAULT_GAME_HEIGHT,
      backgroundColor: DEFAULT_BACKGROUND_COLOR,
      scripts: {},
    });
    expect(resolved.manifest.title).toBe('Minimal');
  });

  it('uses the manifest display settings', () => {
    const manifest = minimalManifest();
    manifest.display = { width: 800, height: 1400, backgroundColor: '#ABCDEF' };
    const resolved = resolveGameOptions({ parent: 'root', manifest });
    expect(resolved).toMatchObject({ width: 800, height: 1400, backgroundColor: '#ABCDEF' });
  });

  it('picks a valid seed when none is given', () => {
    const { seed } = resolveGameOptions({ parent: 'game', manifest: minimalManifest() });
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
  });

  it.each([-1, 1.5, 2 ** 32, Number.NaN])('rejects bad seed %s', (seed) => {
    expect(() => resolveGameOptions({ parent: 'game', manifest: minimalManifest(), seed })).toThrow(
      /createGame: "seed" must be a whole number/,
    );
  });

  it('rejects an invalid manifest with readable errors', () => {
    const manifest = minimalManifest();
    manifest.player = 'hro';
    let error: unknown;
    try {
      resolveGameOptions({ parent: 'game', manifest });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ManifestError);
    expect((error as ManifestError).errors[0]).toMatch(
      /^player: Unknown entity "hro"\. Did you mean "hero"\?/,
    );
    expect((error as ManifestError).message).toMatch(/^Invalid game manifest:\n- player:/);
  });

  it('rejects an empty parent id', () => {
    expect(() => resolveGameOptions({ parent: '  ', manifest: minimalManifest() })).toThrow(
      /"parent" must be/,
    );
  });
});
