import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, describe, expect, it } from 'vitest';
import { validateGameManifest, type GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import {
  attachSprites,
  cutOutSprite,
  HERO_SPRITE_FILE,
  makeSprite,
  SPRITE_SIZE,
} from './sprites.js';
import { fakeMakers, readLibraryIndex } from './made-path.js';
import { makeWorldThings, worldLibraryModels } from './world-look.js';
import { MODEL_KINDS, type MadeModel } from './models.js';
import { writeGame } from './writer.js';

const dirs: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'hero-sprite-'));
  dirs.push(dir);
  return dir;
};
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

/** A kid's hero picture: an orange body with a grey belly patch, on a light grey background. */
async function heroPicture(): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">
    <rect width="400" height="300" fill="#dcdcdc"/>
    <rect x="160" y="60" width="80" height="200" fill="#ff8800"/>
    <rect x="185" y="120" width="30" height="40" fill="#dcdcdc"/>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function pixels(png: Buffer) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alpha = (x: number, y: number) => data[(y * info.width + x) * 4 + 3]!;
  return { info, alpha };
}

function flatGame(): GameManifest {
  const parsed = validateGameManifest(
    JSON.parse(
      readFileSync(join(repoRoot, 'games/reference/fox-forest/src/manifest.json'), 'utf8'),
    ),
  );
  if (!parsed.ok) throw new Error('fox-forest manifest is invalid');
  return parsed.value;
}

describe('the kid’s hero as a flat sprite', () => {
  it('cuts the hero out of its plain background, square, feet at the bottom', async () => {
    const sprite = await cutOutSprite(await heroPicture());
    expect(sprite).toBeDefined();
    const { info, alpha } = await pixels(sprite!);
    expect([info.width, info.height]).toEqual([SPRITE_SIZE, SPRITE_SIZE]);
    // The background is gone; the hero (2 wide by 5 tall) is centered with its feet down.
    expect(alpha(5, 5)).toBe(0);
    expect(alpha(SPRITE_SIZE - 5, SPRITE_SIZE / 2)).toBe(0);
    expect(alpha(SPRITE_SIZE / 2, SPRITE_SIZE - 3)).toBe(255);
    expect(alpha(SPRITE_SIZE / 2, 10)).toBe(255);
    // The grey patch inside the hero isn't background: the outline cuts it off from the edges.
    expect(alpha(SPRITE_SIZE / 2, Math.round(SPRITE_SIZE * 0.4))).toBe(255);
  });

  it('keeps a pale hero whole on light grey, and takes its soft shadow away', async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
      <defs><radialGradient id="s"><stop offset="0" stop-color="#b4b4b4"/><stop offset="1" stop-color="#d6d6d6"/></radialGradient></defs>
      <rect width="400" height="400" fill="#d6d6d6"/>
      <ellipse cx="200" cy="340" rx="180" ry="36" fill="url(#s)"/>
      <rect x="140" y="60" width="120" height="280" fill="#ebe4de"/>
    </svg>`;
    const picture = await sharp(Buffer.from(svg)).png().toBuffer();
    const sprite = await cutOutSprite(picture, { square: false, size: 280 });
    const { info, alpha } = await pixels(sprite!);
    // Just the hero (120 by 280): no shadow beside it, and nothing missing inside.
    expect(info.height).toBe(280);
    expect(Math.abs(info.width - 120)).toBeLessThan(4);
    for (const y of [20, 140, 260]) expect(alpha(Math.round(info.width / 2), y)).toBe(255);
  });

  it('keeps a see-through picture as it is', async () => {
    const card = readFileSync(
      join(repoRoot, 'apps/web/public/cards/kenney-cube-pets--animal-fox.png'),
    );
    const sprite = await cutOutSprite(card);
    expect(sprite).toBeDefined();
    const { alpha } = await pixels(sprite!);
    expect(alpha(2, 2)).toBe(0);
    expect(alpha(SPRITE_SIZE / 2, SPRITE_SIZE - 40)).toBeGreaterThan(200);
  });

  it('gives up on a picture with no hero to cut out', async () => {
    const plain = await sharp({
      create: { width: 200, height: 200, channels: 3, background: '#dcdcdc' },
    })
      .png()
      .toBuffer();
    expect(await cutOutSprite(plain)).toBeUndefined();
    const noise = await sharp(
      Buffer.from(Array.from({ length: 64 * 64 * 3 }, (_, i) => (i * 97) % 256)),
      { raw: { width: 64, height: 64, channels: 3 } },
    )
      .png()
      .toBuffer();
    expect(await cutOutSprite(noise)).toBeUndefined();
  });

  it('is the same sprite every time', async () => {
    const picture = await heroPicture();
    expect((await cutOutSprite(picture))!.equals((await cutOutSprite(picture))!)).toBe(true);
  });

  it("fills a flat launch's player slot, never a 3D game's or a sneak peek's", async () => {
    const file = join(tempDir(), 'hero-sprite.png');
    writeFileSync(file, (await cutOutSprite(await heroPicture()))!);
    const made: MadeModel[] = [
      { id: 'made-hero-sprite', file, kinds: ['hero'], words: [], player: true, sprite: true },
    ];
    const manifest = flatGame();
    const root = tempDir();
    const { dir } = writeGame(manifest, undefined, { id: 'flat', root, made });
    const pack = JSON.parse(readFileSync(join(dir, 'src', 'asset-pack.json'), 'utf8')) as Record<
      string,
      string
    >;
    expect(pack[manifest.entities[manifest.player]!.asset!]).toBe(HERO_SPRITE_FILE);
    expect(readFileSync(join(dir, 'public', HERO_SPRITE_FILE)).equals(readFileSync(file))).toBe(
      true,
    );

    const peek = writeGame(manifest, undefined, { id: 'peek', root, made, sneakPeek: true });
    expect(existsSync(join(peek.dir, 'public', HERO_SPRITE_FILE))).toBe(false);
    const threeD: GameManifest = { ...manifest, display: { ...manifest.display, view: '3d' } };
    expect(attachSprites(threeD, tempDir(), made)).toEqual({});
    // A made model (not a sprite) isn't a flat game's hero.
    expect(attachSprites(manifest, tempDir(), [{ ...made[0]!, sprite: false }])).toEqual({});
  });
});

const DRAWN = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

/** A flat picture of a piece: a colored ellipse on the plain background the prompt asks for. */
const piecePicture = (color: string, rx = 150, ry = 100) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#dcdcdc"/><ellipse cx="200" cy="200" rx="${rx}" ry="${ry}" fill="${color}"/></svg>`,
    ),
  )
    .png()
    .toBuffer();

describe('the pieces a kid named, as flat sprites', () => {
  /** A flat game whose slots are named as a coder names them. */
  function game(): GameManifest {
    const base = flatGame();
    const shape = { shape: 'circle', color: '#fa5252' } as const;
    const box = { width: 56, height: 56 };
    return {
      ...base,
      assets: {
        ...base.assets,
        'thunder-bee': { kind: 'enemy', placeholder: shape },
        'red-mushroom': { kind: 'hazard', placeholder: shape },
        'blue-mushroom': { kind: 'collectible', placeholder: shape },
        'snack-1': { kind: 'collectible', placeholder: shape },
        'ice-block': { kind: 'terrain', placeholder: shape },
      },
      entities: {
        ...base.entities,
        'thunder-bee': { asset: 'thunder-bee', size: box, behaviors: [] },
        'red-mushroom': { asset: 'red-mushroom', size: box, behaviors: [] },
        'blue-mushroom': { asset: 'blue-mushroom', size: box, behaviors: [] },
        // Named by what draws it, not by its slot.
        'golden-acorn': { asset: 'snack-1', size: box, behaviors: [] },
        'ice-block': { asset: 'ice-block', size: box, behaviors: [{ type: 'solid' }] },
      },
    };
  }

  const sprite = (dir: string, id: string, words: string[], more: Partial<MadeModel> = {}) => {
    const file = join(dir, `${id}.png`);
    writeFileSync(file, id);
    return { id, file, kinds: [...MODEL_KINDS], words, sprite: true, ...more } as MadeModel;
  };

  it('go in the slots that name them, and nowhere else', () => {
    const dir = tempDir();
    const made = [
      sprite(dir, 'bee', ['thunder', 'bee']),
      sprite(dir, 'blue', ['blue', 'mushroom']),
      sprite(dir, 'red', ['red', 'mushroom']),
      sprite(dir, 'acorn', ['golden', 'acorns']),
      sprite(dir, 'ice', ['ice', 'block']),
      // From the shared library: only a slot that names all of it.
      sprite(dir, 'slime', ['royal', 'slime'], { whole: true }),
    ];
    const out = tempDir();
    expect(attachSprites(game(), out, made)).toEqual({
      'thunder-bee': 'sprites/bee.png',
      'red-mushroom': 'sprites/red.png',
      'blue-mushroom': 'sprites/blue.png',
      'snack-1': 'sprites/acorn.png',
    });
    expect(readFileSync(join(out, 'public/sprites/acorn.png'), 'utf8')).toBe('acorn');
    // Solid ground keeps its look, and what no slot names isn't copied.
    expect(existsSync(join(out, 'public/sprites/ice.png'))).toBe(false);
    expect(attachSprites({ ...game(), display: { view: '3d' } }, tempDir(), made)).toEqual({});
  });

  it('are drawn, checked and cut out, then shared with flat games only', async () => {
    const library = { dir: join(tempDir(), 'library') };
    const makers = fakeMakers({ refuse: ['mascot'] });
    const prompts: string[] = [];
    const make = (flat: boolean, names: string[]) =>
      makeWorldThings({
        things: [],
        pieces: names.map((name) => ({ name, description: 'a danger', role: 'enemy' as const })),
        outDir: tempDir(),
        library,
        look: 'flat',
        ...(flat && { flat }),
        draw: async (prompt: string) => {
          prompts.push(prompt);
          const data = (await piecePicture('#e8590c')).toString('base64');
          return { data, mimeType: 'image/png', usage: DRAWN };
        },
        check: (picture, idea) =>
          Promise.resolve({ ok: !idea.name.includes('mascot'), reason: 'a lookalike' }),
        makeModel: flat ? makeSprite : makers.makeModel,
      });
    // The packs have a bee model, but a flat game can't draw it.
    const made = await make(true, ['bee', 'famous mascot']);
    expect(made).toMatchObject([
      { name: 'bee', from: 'made' },
      { name: 'famous mascot', failed: { step: 'check' } },
    ]);
    expect(prompts[0]).toMatch(/^A flat 2D drawing of a bee/);
    const { width, height } = await sharp(made[0]!.file).metadata();
    // Its own proportions (3 wide, 2 tall), not a square.
    expect(width).toBe(SPRITE_SIZE);
    expect(height).toBeCloseTo((SPRITE_SIZE * 2) / 3, -1);
    expect(readLibraryIndex(library)).toMatchObject([{ name: 'bee', look: 'flat', sprite: true }]);
    expect(worldLibraryModels(library, 'flat')).toMatchObject([{ sprite: true, whole: true }]);

    // The next kid's flat game gets it for free; a 3D game never does.
    prompts.length = 0;
    expect(await make(true, ['bees'])).toMatchObject([{ from: 'library', file: made[0]!.file }]);
    expect(prompts).toEqual([]);
    const solid = await make(false, ['bee']);
    expect(solid[0]!.file).not.toBe(made[0]!.file);
  });
});
