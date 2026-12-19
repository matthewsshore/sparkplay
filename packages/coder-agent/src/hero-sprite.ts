/**
 * The kid's own hero in a flat (2D) game: the "Make my own" picture they picked, cut out from its
 * plain background as a sprite and put in the player's asset slot (the 3D games get a model made
 * from the same picture instead).
 *
 * Safe: the picture is the one the kid already saw, which passed the picture checks (safety and
 * lookalikes) when it was drawn; cutting it out only removes its background. Deterministic: plain
 * pixel code, and a sprite changes only how the hero is drawn, never the game's logic.
 */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { IMAGE_SLOT_KINDS, type GameManifest } from '@sparkplay/spec';
import type { MadeModel } from './models.js';

/** Sprite size in pixels (square): sharp at the largest a flat game draws a hero. */
export const SPRITE_SIZE = 256;
/** Where the sprite is served from, inside the game's folder. */
export const HERO_SPRITE_FILE = 'sprites/hero.png';

/** How far (RGB distance) a pixel can be from the background color and still be background. */
const BACKGROUND_DISTANCE = 48;
/** Largest side the picture is worked on at (the sprite is smaller). */
const WORK_SIZE = 512;

/**
 * Cuts a hero out of its picture: a picture with a see-through background keeps it; otherwise
 * the plain background (the hero prompt asks for light grey) is flood-filled from the edges and
 * made see-through, with a soft edge. The hero is cropped, set on a square with its feet at the
 * bottom, and shrunk to `SPRITE_SIZE`. Undefined when no hero stands out from a background (all
 * one color, or no background found), so the game keeps its usual look.
 */
export async function cutOutSprite(
  picture: Buffer,
  size: number = SPRITE_SIZE,
): Promise<Buffer | undefined> {
  const { data, info } = await sharp(picture)
    .rotate()
    .resize(WORK_SIZE, WORK_SIZE, { fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const px = new Uint8Array(data.buffer, data.byteOffset, data.length);
  const border: number[] = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) border.push(y * w, y * w + w - 1);
  const clearEdges = border.filter((i) => px[i * 4 + 3]! < 128).length / border.length;
  if (clearEdges < 0.9) removeBackground(px, w, h, border);
  // The hero's box: every pixel that's mostly there.
  let left = w;
  let right = -1;
  let top = h;
  let bottom = -1;
  let solid = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (px[(y * w + x) * 4 + 3]! > 24) {
        solid++;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
  // Nothing there, or nothing taken away (no background to cut the hero out of).
  if (solid < w * h * 0.01 || solid > w * h * 0.92) return undefined;
  const cropW = right - left + 1;
  const cropH = bottom - top + 1;
  const side = Math.max(cropW, cropH);
  const hero = await sharp(Buffer.from(px.buffer, px.byteOffset, px.length), {
    raw: { width: w, height: h, channels: 4 },
  })
    .extract({ left, top, width: cropW, height: cropH })
    .png()
    .toBuffer();
  // Centered left to right, feet on the bottom edge (where the hero's box meets the ground).
  // (Two steps: sharp always resizes before it extends.)
  const padLeft = Math.floor((side - cropW) / 2);
  const square = await sharp(hero)
    .extend({
      top: side - cropH,
      bottom: 0,
      left: padLeft,
      right: side - cropW - padLeft,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();
  return sharp(square).resize(size, size).png().toBuffer();
}

/**
 * Makes the background see-through: the edges' usual color, flood-filled from every edge pixel
 * close to it (so a grey inside the hero, cut off by its outline, stays). Pixels just inside
 * that are near the background color fade, so the edge isn't jagged.
 */
function removeBackground(px: Uint8Array, w: number, h: number, border: readonly number[]): void {
  const median = (channel: number) => {
    const values = border.map((i) => px[i * 4 + channel]!).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)]!;
  };
  const bg = [median(0), median(1), median(2)] as const;
  const distance = (i: number) =>
    Math.hypot(px[i * 4]! - bg[0], px[i * 4 + 1]! - bg[1], px[i * 4 + 2]! - bg[2]);
  const isBackground = new Uint8Array(w * h);
  const stack: number[] = [];
  for (const i of border)
    if (!isBackground[i] && distance(i) < BACKGROUND_DISTANCE) {
      isBackground[i] = 1;
      stack.push(i);
    }
  while (stack.length > 0) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    const next = [x > 0 && i - 1, x < w - 1 && i + 1, y > 0 && i - w, y < h - 1 && i + w];
    for (const n of next)
      if (n !== false && !isBackground[n] && distance(n) < BACKGROUND_DISTANCE) {
        isBackground[n] = 1;
        stack.push(n);
      }
  }
  for (let i = 0; i < w * h; i++) {
    if (isBackground[i]) {
      px[i * 4 + 3] = 0;
      continue;
    }
    const x = i % w;
    const touches =
      (x > 0 && isBackground[i - 1]) ||
      (x < w - 1 && isBackground[i + 1]) ||
      (i >= w && isBackground[i - w]) ||
      (i < w * (h - 1) && isBackground[i + w]);
    const d = distance(i);
    if (touches && d < BACKGROUND_DISTANCE * 2)
      px[i * 4 + 3] = Math.round(
        (px[i * 4 + 3]! * (d - BACKGROUND_DISTANCE)) / BACKGROUND_DISTANCE,
      );
  }
}

/**
 * Puts the kid's hero sprite (a `sprite` made model marked `player`) in a flat game's player slot:
 * copied to `public/sprites/hero.png`, returning its asset pack entry. Nothing for a 3D game, a
 * game with no made sprite, or a player with no image slot.
 */
export function attachHeroSprite(
  manifest: GameManifest,
  gameDir: string,
  made: readonly MadeModel[] = [],
): Record<string, string> {
  if (manifest.display?.view === '3d') return {};
  const sprite = made.find((m) => m.sprite && m.player);
  const slot = manifest.entities[manifest.player]?.asset;
  if (!sprite || !slot || !existsSync(sprite.file)) return {};
  const kind = manifest.assets[slot]?.kind;
  if (!kind || !(IMAGE_SLOT_KINDS as readonly string[]).includes(kind)) return {};
  if (kind === 'background' || kind === 'ui') return {};
  const to = join(gameDir, 'public', HERO_SPRITE_FILE);
  mkdirSync(join(to, '..'), { recursive: true });
  copyFileSync(sprite.file, to);
  return { [slot]: HERO_SPRITE_FILE };
}
