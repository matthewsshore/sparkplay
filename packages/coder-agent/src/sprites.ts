/**
 * The kid's own pictures in a flat (2D) game, cut out from their plain backgrounds as sprites and
 * put in the asset slots: the "Make my own" hero they picked as the player, and the pieces they
 * named (dangers, things to collect, power-ups, the pet) wherever a slot names them. The 3D
 * games get models made from the same kind of picture instead.
 *
 * Safe: every picture passed the picture checks (safety and lookalikes) when it was drawn;
 * cutting it out only removes its background. Deterministic: plain pixel code, and a sprite
 * changes only how a thing is drawn, never the game's logic.
 */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { IMAGE_SLOT_KINDS, type GameManifest } from '@sparkplay/spec';
import type { PathMakers } from './made-path.js';
import {
  madeModelFits,
  MODEL_KINDS,
  slotWords,
  wordsOf,
  type MadeModel,
  type ModelKind,
} from './models.js';

/** A sprite's longest side in pixels: sharp at the largest a flat game draws a hero. */
export const SPRITE_SIZE = 256;
/** Where the sprite is served from, inside the game's folder. */
export const HERO_SPRITE_FILE = 'sprites/hero.png';

/** How far (RGB distance) an edge pixel can be from the background color to start clearing there. */
const BACKGROUND_DISTANCE = 48;
/** This close to the background color is background, when nothing separates it from the rest. */
const SAME_COLOR = 9;
/** The largest change from one background pixel to the next; the hero's outline changes more. */
const SAME_STEP = 8;
/** The same inside a soft shadow or a gentle change of light, which can end up far darker. */
const SHADE_STEP = 6;
/** How far a shade's color can lean from the background's own (a cream shell leans further). */
const SHADE_HUE = 5;
/** Leftover specks smaller than this share of the picture go with the background. */
const SPECK = 0.0004;
/** Largest side the picture is worked on at (the sprite is smaller). */
const WORK_SIZE = 512;

/**
 * Cuts a hero (or a piece) out of its picture: a picture with a see-through background keeps it; otherwise
 * the plain background (the hero prompt asks for light grey) is flood-filled from the edges and
 * made see-through, with a soft edge. The hero is cropped, set on a square with its feet at the
 * bottom (`square: false` keeps the crop's own proportions), and sized to `size` (`SPRITE_SIZE` by
 * default) on its longest side. Undefined when no hero stands out from a background (all
 * one color, or no background found), so the game keeps its usual look.
 */
export async function cutOutSprite(
  picture: Buffer,
  options: { square?: boolean; size?: number } = {},
): Promise<Buffer | undefined> {
  const size = options.size ?? SPRITE_SIZE;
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
  if (clearEdges < 0.9) {
    // Judged on a copy without the picture's noise (a median keeps the outlines sharp).
    const smooth = await sharp(px, { raw: { width: w, height: h, channels: 4 } })
      .median(3)
      .raw()
      .toBuffer();
    removeBackground(px, smooth, w, h, border);
  }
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
  if (options.square === false)
    return sharp(hero).resize(size, size, { fit: 'inside' }).png().toBuffer();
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
 * Makes the background see-through: flood-filled from the picture's edges, one pixel to the next
 * only where the color barely changes, so it stops at the hero's outline even when the hero is
 * nearly the background's color (a white robot on light grey). It takes the background's own color
 * and its shades (a soft shadow on the ground); a grey inside the hero stays. Pixels just inside
 * that are near the background color fade, so the edge isn't jagged.
 */
function removeBackground(
  picture: Uint8Array,
  px: Uint8Array,
  w: number,
  h: number,
  border: readonly number[],
): void {
  const median = (channel: number) => {
    const values = border.map((i) => px[i * 4 + channel]!).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)]!;
  };
  const bg = [median(0), median(1), median(2)] as const;
  const distance = (i: number) =>
    Math.hypot(px[i * 4]! - bg[0], px[i * 4 + 1]! - bg[1], px[i * 4 + 2]! - bg[2]);
  const step = (i: number, n: number) =>
    Math.hypot(
      px[i * 4]! - px[n * 4]!,
      px[i * 4 + 1]! - px[n * 4 + 1]!,
      px[i * 4 + 2]! - px[n * 4 + 2]!,
    );
  // The background's color, only darker or a little lighter: its light changes, not its hue.
  const light = Math.max(1, bg[0] + bg[1] + bg[2]);
  const isShade = (i: number) => {
    const k = (px[i * 4]! + px[i * 4 + 1]! + px[i * 4 + 2]!) / light;
    if (k < 0.45 || k > 1.1) return false;
    return bg.every((c, channel) => Math.abs(px[i * 4 + channel]! - c * k) < SHADE_HUE);
  };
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
    for (const n of next) {
      if (n === false || isBackground[n]) continue;
      const change = step(i, n);
      if ((change < SAME_STEP && distance(n) < SAME_COLOR) || (change < SHADE_STEP && isShade(n))) {
        isBackground[n] = 1;
        stack.push(n);
      }
    }
  }
  clearSpecks(isBackground, w, h);
  for (let i = 0; i < w * h; i++) {
    if (isBackground[i]) {
      picture[i * 4 + 3] = 0;
      continue;
    }
    const x = i % w;
    const touches =
      (x > 0 && isBackground[i - 1]) ||
      (x < w - 1 && isBackground[i + 1]) ||
      (i >= w && isBackground[i - w]) ||
      (i < w * (h - 1) && isBackground[i + w]);
    const d = distance(i);
    if (touches && d < BACKGROUND_DISTANCE)
      picture[i * 4 + 3] = Math.round((picture[i * 4 + 3]! * d) / BACKGROUND_DISTANCE);
  }
}

/** Gives the background every small island of leftover pixels (noise around the hero). */
function clearSpecks(isBackground: Uint8Array, w: number, h: number): void {
  const seen = Uint8Array.from(isBackground);
  for (let start = 0; start < w * h; start++) {
    if (seen[start]) continue;
    seen[start] = 1;
    const island = [start];
    for (let at = 0; at < island.length; at++) {
      const i = island[at]!;
      const x = i % w;
      const next = [x > 0 && i - 1, x < w - 1 && i + 1, i >= w && i - w, i < w * (h - 1) && i + w];
      for (const n of next)
        if (n !== false && !seen[n]) {
          seen[n] = 1;
          island.push(n);
        }
    }
    if (island.length < w * h * SPECK) for (const i of island) isBackground[i] = 1;
  }
}

/**
 * The made path's "maker" for a flat game (`PathMakers.makeModel`): the checked picture cut out
 * as a sprite, in its own proportions (the SDK fits it to its box). Throws when nothing stands
 * out from the background, so the piece keeps its shape.
 */
export const makeSprite: PathMakers['makeModel'] = async ({ picture, id, outDir }) => {
  const sprite = await cutOutSprite(picture, { square: false });
  if (!sprite) throw new Error("couldn't cut it out of its picture");
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, `${id}-sprite.png`);
  writeFileSync(file, sprite);
  return { file, rigged: false };
};

/** Slot kinds a piece's sprite can fill (solid terrain is ground, so it keeps its look). */
const PIECE_SLOTS: readonly string[] = MODEL_KINDS;

/**
 * Puts the kid's sprites in a flat game's asset slots, copied to `public/sprites/`, and returns
 * their asset pack entries: the hero (marked `player`) in the player's slot, whatever it's called,
 * and each piece (a danger, a thing to collect, a pet) in the slots that name it (`madeModelFits`,
 * as made models are matched in 3D). A slot nothing names keeps its shape. Nothing for a 3D game.
 */
export function attachSprites(
  manifest: GameManifest,
  gameDir: string,
  made: readonly MadeModel[] = [],
): Record<string, string> {
  if (manifest.display?.view === '3d') return {};
  const sprites = made.filter((m) => m.sprite && existsSync(m.file));
  const pack: Record<string, string> = {};
  const put = (slot: string, sprite: MadeModel, name: string) => {
    const to = join(gameDir, 'public', name);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(sprite.file, to);
    pack[slot] = name;
  };
  const player = manifest.entities[manifest.player]?.asset;
  const hero = sprites.find((m) => m.player);
  const playerKind = player && manifest.assets[player]?.kind;
  if (
    hero &&
    playerKind &&
    (IMAGE_SLOT_KINDS as readonly string[]).includes(playerKind) &&
    playerKind !== 'background' &&
    playerKind !== 'ui'
  )
    put(player, hero, HERO_SPRITE_FILE);
  const pieces = sprites.filter((m) => !m.player);
  for (const [slot, { kind }] of Object.entries(manifest.assets)) {
    if (slot === player || !PIECE_SLOTS.includes(kind)) continue;
    const users = Object.entries(manifest.entities).filter(([, e]) => e.asset === slot);
    if (users.some(([, e]) => e.behaviors.some((b) => b.type === 'solid'))) continue;
    const piece = bestPiece([slot, ...users.map(([id]) => id)], kind as ModelKind, pieces);
    if (piece) put(slot, piece, `sprites/${piece.id}.png`);
  }
  return pack;
}

/** The piece a slot's names call for: most words in common, the game's own before the library's. */
function bestPiece(
  names: readonly string[],
  kind: ModelKind,
  pieces: readonly MadeModel[],
): MadeModel | undefined {
  const { words, heads } = slotWords(names, kind);
  // Colors never pick a piece, but they tell a red mushroom from a blue one.
  const all = new Set(names.flatMap(wordsOf));
  let best: MadeModel | undefined;
  let bestScore = 0;
  for (const piece of pieces) {
    const own = piece.words.flatMap(wordsOf);
    if (!piece.kinds.includes(kind) || !madeModelFits(own, words, heads, piece.whole)) continue;
    const score = own.filter((w) => all.has(w)).length + own.filter((w) => heads.has(w)).length;
    if (score > bestScore) {
      best = piece;
      bestScore = score;
    }
  }
  return best;
}
