import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ModelLibrary } from './models.js';
import { buildWorld, pickArt, worldMissingArt } from './world-build.js';

const library: ModelLibrary = {
  packs: [
    {
      id: 'kit',
      catalog: {
        name: 'Kit',
        shared: ['License.txt'],
        models: [
          { id: 'tree-large', kinds: ['terrain'], words: ['tree'] },
          { id: 'crate', kinds: ['terrain'], words: ['crate', 'sofa'] },
          { id: 'animal-cat', kinds: ['hero'], words: ['cat'] },
        ],
      },
    },
  ],
};

function fixtures() {
  const root = mkdtempSync(join(tmpdir(), 'world-build-'));
  const packs = join(root, 'packs');
  mkdirSync(join(packs, 'kit', 'models'), { recursive: true });
  for (const id of ['tree-large', 'crate', 'animal-cat'])
    writeFileSync(join(packs, 'kit', 'models', `${id}.glb`), id);
  writeFileSync(join(packs, 'kit', 'License.txt'), 'CC0');
  const generated = join(root, 'generated');
  mkdirSync(generated);
  writeFileSync(join(generated, 'coral.glb'), 'coral');
  return { root, packs, generated };
}

const world = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../../benchmark/worlds/mermaid-reef.json'), 'utf8'),
) as unknown;

describe('building a world for the world player', () => {
  it('uses a generated model named after the thing, else a library model that is the thing', () => {
    const f = fixtures();
    expect(pickArt('pink coral', library, f.generated, f.packs)?.url).toBe(
      'models/generated/coral.glb',
    );
    expect(pickArt('tree', library, f.generated, f.packs)?.url).toBe('models/kit/tree-large.glb');
    // A stand-in the catalog allows for games is not art for a world.
    expect(pickArt('sofa', library, f.generated, f.packs)).toBeUndefined();
  });

  it('writes the page, the world, the art map and the models it uses', () => {
    const f = fixtures();
    const out = join(f.root, 'out');
    const built = buildWorld(world, out, library, f.generated, f.packs);
    expect(existsSync(join(out, 'index.html'))).toBe(true);
    expect(lstatSync(join(out, 'node_modules', '@sparkplay', 'world')).isSymbolicLink()).toBe(true);
    const art = JSON.parse(readFileSync(join(out, 'public', 'art.json'), 'utf8')) as Record<
      string,
      string | null
    >;
    expect(art).toEqual(built.art);
    expect(art.coral).toBe('models/generated/coral.glb');
    expect(art.mermaid).toBeNull();
    expect(readFileSync(join(out, 'public', 'models', 'generated', 'coral.glb'), 'utf8')).toBe(
      'coral',
    );
    expect(existsSync(join(out, 'public', 'models', 'kit', 'License.txt'))).toBe(
      Object.values(art).some((u) => u?.startsWith('models/kit/')),
    );
    expect(JSON.parse(readFileSync(join(out, 'public', 'world.json'), 'utf8'))).toMatchObject({
      id: 'mermaid-reef',
    });
  });

  it("refuses a world that doesn't fit the format", () => {
    const f = fixtures();
    expect(() =>
      buildWorld({ id: 'x' }, join(f.root, 'bad'), library, f.generated, f.packs),
    ).toThrow("doesn't fit the format");
  });

  it('lists the missing art, most noticed first: you, then pets, then the rest', () => {
    const f = fixtures();
    const missing = worldMissingArt(world, library, f.generated);
    expect(missing[0]).toMatchObject({ thing: 'mermaid', character: true });
    expect(missing.some((m) => m.thing === 'coral')).toBe(false);
    const firstProp = missing.findIndex((m) => !m.character);
    expect(missing.slice(firstProp).every((m) => !m.character)).toBe(true);
  });
});

describe('world art', () => {
  it("doesn't use a platformer's ground block as grass or rocks", () => {
    const lib: ModelLibrary = {
      packs: [
        {
          id: 'p',
          catalog: {
            name: 'P',
            shared: [],
            models: [{ id: 'block-grass', kinds: ['terrain'], words: ['grass', 'block'] }],
          },
        },
      ],
    };
    expect(pickArt('grass', lib, '/nowhere', '/nowhere')).toBeUndefined();
    expect(pickArt('grass block', lib, '/nowhere', '/nowhere')?.url).toBe(
      'models/p/block-grass.glb',
    );
  });
});
