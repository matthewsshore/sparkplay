/**
 * Floors for top-down 3D games. A top-down game's first background layer is its floor; a flat
 * colored plane looked like "a box", so the floor gets a tile pattern that fits the setting,
 * picked from the layer's slot name ("space-station-floor" → metal deck plates, "meadow" →
 * grass, "castle-courtyard" → stone), drawn on a canvas in the layer's color. Low walls frame
 * the play area. Look only: nothing here affects the game.
 */
import { hashString } from '../assets/placeholders.js';

export const FLOOR_STYLES = [
  'metal',
  'grass',
  'stone',
  'sand',
  'wood',
  'ice',
  'water',
  'tiles',
] as const;
export type FloorStyle = (typeof FLOOR_STYLES)[number];

const STYLE_WORDS: Record<Exclude<FloorStyle, 'tiles'>, string[]> = {
  metal: [
    'metal',
    'station',
    'deck',
    'space',
    'ship',
    'spaceship',
    'engine',
    'lab',
    'robot',
    'factory',
    'steel',
    'tech',
    'base',
    'moon',
    'mars',
    'rocket',
    'cyber',
  ],
  grass: [
    'grass',
    'meadow',
    'garden',
    'park',
    'field',
    'forest',
    'jungle',
    'lawn',
    'farm',
    'hill',
    'yard',
    'woods',
    'nature',
  ],
  stone: [
    'stone',
    'castle',
    'dungeon',
    'cave',
    'temple',
    'rock',
    'brick',
    'ruin',
    'courtyard',
    'path',
    'street',
    'city',
    'tomb',
    'crypt',
  ],
  sand: ['sand', 'beach', 'desert', 'dune', 'island', 'shore'],
  wood: [
    'wood',
    'wooden',
    'house',
    'kitchen',
    'school',
    'cabin',
    'barn',
    'attic',
    'library',
    'bedroom',
    'home',
    'ship-deck',
    'pirate',
  ],
  ice: ['ice', 'snow', 'winter', 'frozen', 'arctic', 'igloo', 'glacier'],
  water: ['water', 'ocean', 'sea', 'pond', 'lake', 'river', 'pool', 'underwater', 'reef'],
};

/** The floor style a slot name suggests (`tiles` when it says nothing familiar). */
export function floorStyle(slot: string): FloorStyle {
  const words = slot
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  // The most specific word wins: check the name's words from last to first ("grass-roof" is a roof).
  for (const word of [...words].reverse())
    for (const [style, list] of Object.entries(STYLE_WORDS))
      if (list.includes(word) || list.includes(word.replace(/s$/, ''))) return style as FloorStyle;
  return 'tiles';
}

/** A hex color made lighter (amount > 0) or darker (< 0), for tile edges and highlights. */
export function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const channel = (shift: number) => {
    const c = (n >> shift) & 255;
    const v = amount >= 0 ? c + (255 - c) * amount : c * (1 + amount);
    return Math.round(Math.max(0, Math.min(255, v)));
  };
  return `#${[16, 8, 0].map((s) => channel(s).toString(16).padStart(2, '0')).join('')}`;
}

/** A small seeded random source, so a floor looks the same every time. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pixels of one repeat of the pattern (the texture repeats across the floor). */
export const FLOOR_TILE_PX = 256;

/** Draws one repeat of a floor pattern in `color` (a 2D canvas context of FLOOR_TILE_PX²). */
export function drawFloor(
  ctx: CanvasRenderingContext2D,
  style: FloorStyle,
  color: string,
  seed: string,
): void {
  const S = FLOOR_TILE_PX;
  const rand = seeded(hashString(seed));
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, S, S);
  const dark = shade(color, -0.28);
  const light = shade(color, 0.14);
  switch (style) {
    case 'metal': {
      // Four deck plates with seams, rivets and a slight sheen.
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++) {
          const px = x * (S / 2);
          const py = y * (S / 2);
          ctx.fillStyle = shade(color, (rand() - 0.5) * 0.08);
          ctx.fillRect(px, py, S / 2, S / 2);
          ctx.fillStyle = light;
          ctx.fillRect(px + 6, py + 6, S / 2 - 12, 4);
          ctx.fillStyle = dark;
          const rivets: [number, number][] = [
            [12, 12],
            [S / 2 - 12, 12],
            [12, S / 2 - 12],
            [S / 2 - 12, S / 2 - 12],
          ];
          for (const [rx, ry] of rivets) {
            ctx.beginPath();
            ctx.arc(px + rx, py + ry, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, S, 3);
      ctx.fillRect(0, S / 2 - 1, S, 3);
      ctx.fillRect(0, 0, 3, S);
      ctx.fillRect(S / 2 - 1, 0, 3, S);
      break;
    }
    case 'grass': {
      // Soft patches and little tufts.
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = shade(color, (rand() - 0.5) * 0.16);
        ctx.beginPath();
        ctx.arc(rand() * S, rand() * S, 18 + rand() * 30, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2;
      for (let i = 0; i < 70; i++) {
        const x = rand() * S;
        const y = rand() * S;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3 + rand() * 6, y - 6 - rand() * 5);
        ctx.stroke();
      }
      break;
    }
    case 'stone': {
      // Flagstones in staggered rows.
      const rows = 4;
      const h = S / rows;
      for (let r = 0; r < rows; r++) {
        const offset = r % 2 ? h * 0.8 : 0;
        for (let x = -offset; x < S; x += h * 1.6) {
          ctx.fillStyle = shade(color, (rand() - 0.5) * 0.18);
          ctx.fillRect(x + 3, r * h + 3, h * 1.6 - 6, h - 6);
        }
      }
      ctx.strokeStyle = dark;
      ctx.lineWidth = 4;
      for (let r = 0; r <= rows; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * h);
        ctx.lineTo(S, r * h);
        ctx.stroke();
      }
      break;
    }
    case 'sand': {
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = rand() < 0.5 ? dark : light;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(rand() * S, rand() * S, 2, 2);
      }
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = light;
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const y = (i + 0.5) * (S / 4);
        ctx.beginPath();
        for (let x = 0; x <= S; x += 16) ctx.lineTo(x, y + Math.sin((x / S) * Math.PI * 4) * 6);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'wood': {
      // Planks with grain.
      const planks = 5;
      const w = S / planks;
      for (let p = 0; p < planks; p++) {
        ctx.fillStyle = shade(color, (rand() - 0.5) * 0.16);
        ctx.fillRect(p * w, 0, w, S);
        ctx.strokeStyle = shade(color, -0.12);
        ctx.lineWidth = 1.5;
        for (let g = 0; g < 4; g++) {
          const gx = p * w + 6 + rand() * (w - 12);
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.bezierCurveTo(gx + 4, S / 3, gx - 4, (2 * S) / 3, gx, S);
          ctx.stroke();
        }
        ctx.fillStyle = dark;
        ctx.fillRect(p * w, 0, 3, S);
        ctx.fillRect(p * w, rand() * S, w, 3);
      }
      break;
    }
    case 'ice': {
      ctx.strokeStyle = light;
      ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        let x = rand() * S;
        let y = rand() * S;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          x += (rand() - 0.5) * 70;
          y += (rand() - 0.5) * 70;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }
    case 'water': {
      ctx.strokeStyle = light;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.5;
      for (let i = 0; i < 18; i++) {
        const x = rand() * S;
        const y = rand() * S;
        ctx.beginPath();
        ctx.arc(x, y, 10 + rand() * 18, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'tiles': {
      // Soft two-tone tiles with grout.
      const n = 4;
      const t = S / n;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          ctx.fillStyle = (x + y) % 2 ? shade(color, 0.06) : shade(color, -0.04);
          ctx.fillRect(x * t + 2, y * t + 2, t - 4, t - 4);
        }
      break;
    }
  }
}

/** The color of the low walls around a floor of this style. */
export function wallColor(style: FloorStyle, floor: string): string {
  switch (style) {
    case 'grass':
      return '#3f7d3a'; // a hedge
    case 'water':
    case 'sand':
      return '#c9a46b'; // a sandy edge
    case 'ice':
      return '#e8f3ff'; // snowbanks
    default:
      return shade(floor, -0.35);
  }
}

/**
 * The far hills' color round a walk-around floor: the floor's own (sand hills round a desert,
 * white round ice), unless the world's look gives its ground a color (read from the kid's
 * picture) or the floor is grass, where the look's grass is the light's. A desert used to get
 * the day light's green hills (camel-desert, 2026-12-10).
 */
export function horizonColor(options: {
  style: FloorStyle;
  floor: string;
  /** The world look's grass color, and whether the look set it (not just its light's). */
  grass: string;
  grassFromLook: boolean;
  film: boolean;
}): string {
  if (options.grassFromLook) return shade(options.grass, -0.05);
  if (options.style === 'grass') return options.film ? shade(options.grass, -0.05) : '#5f9e4f';
  if (options.style === 'ice') return '#e6f0fb';
  return shade(options.floor, -0.15);
}
