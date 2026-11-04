/**
 * Placeholder art: every image slot without real art is drawn as a colored shape, so a game
 * runs with no generated assets. Pure functions (no Phaser) so they are unit-testable; the
 * Phaser renderer draws what these describe.
 */
import type { AssetSlot, AssetSlotKind, GameManifest } from '@sparkplay/spec';
import { DEFAULT_ENTITY_SIZE } from '../runtime/world.js';

export type PlaceholderShape = 'rect' | 'circle' | 'triangle' | 'star' | 'diamond';

export interface Placeholder {
  shape: PlaceholderShape;
  /** `#rrggbb` */
  color: string;
}

type ImageKind = Exclude<AssetSlotKind, 'sfx' | 'music'>;

/** Default shape per image slot kind. */
export const DEFAULT_SHAPES: Readonly<Record<ImageKind, PlaceholderShape>> = {
  hero: 'circle',
  enemy: 'triangle',
  collectible: 'star',
  hazard: 'diamond',
  terrain: 'rect',
  background: 'rect',
  ui: 'rect',
};

/** Bright, kid-friendly colors per kind. A slot's id picks one, so similar slots differ. */
export const PALETTES: Readonly<Record<ImageKind, readonly string[]>> = {
  hero: ['#4dabf7', '#38d9a9', '#9775fa', '#f783ac'],
  enemy: ['#ff6b6b', '#ff922b', '#e64980'],
  collectible: ['#ffd43b', '#fab005', '#69db7c', '#66d9e8'],
  // Hazards are the one thing a kid must spot: warning colors only (no grays).
  hazard: ['#ff5400', '#e64980', '#845ef7'],
  terrain: ['#a9746e', '#8d6e63', '#74b816'],
  background: ['#22254a', '#2b2f5c', '#1e3a5f', '#2f4858'],
  ui: ['#f1f3f5', '#dee2e6'],
};

/**
 * Colors that a slot's name suggests ("lava" is orange-red, "gold-coin" gold), so placeholders
 * read as what they are before real art. Checked in order; the first word found wins.
 */
export const NAMED_COLORS: readonly (readonly [RegExp, string])[] = [
  [/lava|fire|flame|magma|ember|spike/, '#ff5400'],
  [/coin|gold|key|star|sun|crown|treasure|honey|banana/, '#ffd43b'],
  [/water|ocean|sea|wave|ice|sky|bubble|rain/, '#4dabf7'],
  [/grass|leaf|leaves|tree|bush|plant|frog|slime|apple-green|lime/, '#69db7c'],
  [/cloud|ghost|snow|egg|milk/, '#e9ecef'],
  [/berry|cherry|apple|strawberry|heart|ruby|tomato/, '#ff6b6b'],
  [/carrot|orange|pumpkin|fox/, '#ff922b'],
  [/grape|plum|gem|crystal|magic|potion/, '#9775fa'],
  [/rock|stone|wall|metal|robot/, '#adb5bd'],
  [/wood|log|crate|dirt|mud|chocolate/, '#a9746e'],
];

/** The color a slot's id suggests, if any. */
export function namedColor(slotId: string): string | undefined {
  const id = slotId.toLowerCase();
  return NAMED_COLORS.find(([re]) => re.test(id))?.[1];
}

/** Stable 32-bit hash of a string (FNV-1a). Visual only; not game randomness. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/** True for slots that hold an image. */
export function isImageSlot(slot: AssetSlot): slot is Extract<AssetSlot, { kind: ImageKind }> {
  return slot.kind !== 'sfx' && slot.kind !== 'music';
}

/** The shape and color a slot is drawn with until real art fills it. */
export function placeholderFor(slotId: string, slot: AssetSlot): Placeholder {
  if (!isImageSlot(slot)) throw new Error(`Slot ${JSON.stringify(slotId)} is a sound slot.`);
  if (slot.placeholder) return { ...slot.placeholder };
  const palette = PALETTES[slot.kind];
  return {
    shape: DEFAULT_SHAPES[slot.kind],
    // Backgrounds stay in their dark palette so everything in front stands out.
    color:
      (slot.kind === 'background' ? undefined : namedColor(slotId)) ??
      palette[hashString(slotId) % palette.length]!,
  };
}

/** Largest texture side, in pixels. */
export const MAX_TEXTURE_SIZE = 1024;

/**
 * Texture size for a slot: the largest entity drawn with it (entities without a size are
 * 64 x 64), capped at {@link MAX_TEXTURE_SIZE}. Sprites are scaled to each entity's size.
 */
export function textureSizeFor(
  manifest: GameManifest,
  slotId: string,
): { width: number; height: number } {
  let width = 0;
  let height = 0;
  for (const entity of Object.values(manifest.entities)) {
    if (entity.asset !== slotId) continue;
    const size = entity.size ?? DEFAULT_ENTITY_SIZE;
    width = Math.max(width, size.width);
    height = Math.max(height, size.height);
  }
  if (width === 0) ({ width, height } = DEFAULT_ENTITY_SIZE);
  return {
    width: Math.min(MAX_TEXTURE_SIZE, Math.ceil(width)),
    height: Math.min(MAX_TEXTURE_SIZE, Math.ceil(height)),
  };
}

export interface Vec {
  x: number;
  y: number;
}

/**
 * Polygon corners for a shape filling a `width` x `height` box (origin top-left).
 * `rect` and `circle` return an empty list; draw them as a rounded rectangle and an ellipse.
 */
export function shapePoints(shape: PlaceholderShape, width: number, height: number): Vec[] {
  const cx = width / 2;
  const cy = height / 2;
  switch (shape) {
    case 'triangle':
      return [
        { x: cx, y: 0 },
        { x: width, y: height },
        { x: 0, y: height },
      ];
    case 'diamond':
      return [
        { x: cx, y: 0 },
        { x: width, y: cy },
        { x: cx, y: height },
        { x: 0, y: cy },
      ];
    case 'star': {
      const points: Vec[] = [];
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 === 0 ? 1 : 0.45;
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        points.push({
          x: cx + Math.cos(angle) * cx * radius,
          y: cy + Math.sin(angle) * cy * radius,
        });
      }
      return points;
    }
    case 'rect':
    case 'circle':
      return [];
  }
}

/** `#rrggbb` to a number Phaser understands. */
export function colorToNumber(color: string): number {
  return Number.parseInt(color.slice(1), 16);
}

/** A darker version of a color (for outlines). `amount` 0..1. */
export function darken(color: string, amount: number): string {
  const n = colorToNumber(color);
  const channel = (shift: number) => Math.round(((n >> shift) & 0xff) * (1 - amount));
  const out = (channel(16) << 16) | (channel(8) << 8) | channel(0);
  return `#${out.toString(16).padStart(6, '0')}`;
}

/** A lighter version of a color (for background patterns). `amount` 0..1. */
export function lighten(color: string, amount: number): string {
  const n = colorToNumber(color);
  const channel = (shift: number) => {
    const c = (n >> shift) & 0xff;
    return Math.round(c + (255 - c) * amount);
  };
  const out = (channel(16) << 16) | (channel(8) << 8) | channel(0);
  return `#${out.toString(16).padStart(6, '0')}`;
}

/** Size of a background pattern tile, in pixels. */
export const BACKGROUND_TILE = 256;

/**
 * Dots for a background slot's pattern tile, placed by a hash of the slot id so each
 * background looks different but always the same. Radii are in pixels.
 */
export function backgroundDots(slotId: string, count = 12): (Vec & { r: number })[] {
  let state = hashString(slotId) || 1;
  const next = () => {
    // xorshift32: visual only, never game randomness.
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4_294_967_296;
  };
  return Array.from({ length: count }, () => ({
    x: next() * BACKGROUND_TILE,
    y: next() * BACKGROUND_TILE,
    r: 2 + next() * 6,
  }));
}
