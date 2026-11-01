import { describe, expect, it } from 'vitest';
import { minimalManifest } from '../runtime/test-manifests.js';
import { isAllowedAssetUrl, resolveAssets } from './asset-pack.js';

function manifestWithSound() {
  const manifest = minimalManifest();
  manifest.assets.ding = { kind: 'sfx' };
  return manifest;
}

describe('resolveAssets', () => {
  it('uses placeholders (and silence) when there is no pack', () => {
    expect(resolveAssets(manifestWithSound())).toEqual([
      { slot: 'hero', source: 'placeholder' },
      { slot: 'star', source: 'placeholder' },
      { slot: 'ding', source: 'silent' },
    ]);
  });

  it('uses pack files for the slots they fill', () => {
    const resolved = resolveAssets(manifestWithSound(), {
      hero: 'art/dragon.png',
      ding: 'sfx/ding.ogg',
    });
    expect(resolved).toEqual([
      { slot: 'hero', source: 'image', url: 'art/dragon.png' },
      { slot: 'star', source: 'placeholder' },
      { slot: 'ding', source: 'audio', url: 'sfx/ding.ogg' },
    ]);
  });

  it('rejects unknown slots', () => {
    expect(() => resolveAssets(minimalManifest(), { dragon: 'a.png' })).toThrow(
      /unknown slot "dragon"\. Slots: hero, star/,
    );
  });

  it('rejects files from other sites', () => {
    expect(() => resolveAssets(minimalManifest(), { hero: 'https://example.com/a.png' })).toThrow(
      /must be a relative path or a data: URL/,
    );
  });
});

describe('isAllowedAssetUrl', () => {
  it.each(['art/hero.png', './hero.png', 'assets/pack-1/hero.webp', 'data:image/png;base64,AAAA'])(
    'allows %s',
    (url) => expect(isAllowedAssetUrl(url)).toBe(true),
  );

  it.each([
    'https://example.com/hero.png',
    'http://x/y.png',
    '//cdn.example.com/hero.png',
    'javascript:alert(1)',
    'data:text/html,<script>',
    'blob:abc',
    '',
  ])('rejects %s', (url) => expect(isAllowedAssetUrl(url)).toBe(false));
});
