import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateWorld } from '@sparkplay/spec';
import { devPictureProvider, pictureViews } from './world-pictures.js';

describe('dev pictures of a world', () => {
  it('frames different views, turned a little each round', () => {
    const one = pictureViews(3, 1);
    expect(one).toHaveLength(3);
    expect(new Set(one.map((v) => v.join()))).toHaveProperty('size', 3);
    expect(pictureViews(3, 2)).not.toEqual(one);
    for (const v of one) expect(v[1]).toBeGreaterThan(1);
  });

  it('pictures a world with the world player', async () => {
    const result = validateWorld(
      JSON.parse(
        readFileSync(
          join(import.meta.dirname, '../../../benchmark/worlds/mermaid-reef.json'),
          'utf8',
        ),
      ),
    );
    if (!result.ok) throw new Error(result.errors.join('; '));
    const out = mkdtempSync(join(tmpdir(), 'pictures-'));
    const provider = devPictureProvider({ outDir: out, urlPrefix: '/pictures/x' });
    const pictures = await provider.draw({ world: result.value, round: 1, count: 2 });
    expect(pictures.map((p) => p.url)).toEqual([
      '/pictures/x/round-1-1.png',
      '/pictures/x/round-1-2.png',
    ]);
    for (const p of pictures) {
      const file = join(out, `${p.id}.png`);
      expect(existsSync(file)).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(20_000);
    }
  }, 120_000);
});
