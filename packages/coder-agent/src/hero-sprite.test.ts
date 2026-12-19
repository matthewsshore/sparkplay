import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, describe, expect, it } from 'vitest';
import { validateGameManifest, type GameManifest } from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { attachHeroSprite, cutOutSprite, HERO_SPRITE_FILE, SPRITE_SIZE } from './hero-sprite.js';
import type { MadeModel } from './models.js';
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
    expect(attachHeroSprite(threeD, tempDir(), made)).toEqual({});
    // A made model (not a sprite) isn't a flat game's hero.
    expect(attachHeroSprite(manifest, tempDir(), [{ ...made[0]!, sprite: false }])).toEqual({});
  });
});
