/**
 * World themes: hand-made settings that dress a 3D walk-around game (top-down or tap-to-move
 * hero) as a real place. The platform picks a theme from the kid's setting and sets
 * `display.theme`; the game then builds the room itself from a model kit: tiled floor, walls
 * round the edges (a low rail on the side nearest the camera, so the hero is never hidden) and
 * furniture in a strip just outside the play area, where nobody walks. Look only: the room
 * never touches the game's rules, and a game whose theme files are missing falls back to the
 * drawn floor.
 *
 * This file is the theme data and the layout (plain numbers, so it can be tested without
 * WebGL); `view.ts` loads the pieces and draws them.
 */
import { GAME_THEMES } from '@sparkplay/spec';
import { hashString } from '../assets/placeholders.js';

export const THEME_IDS = GAME_THEMES;
export type ThemeId = (typeof THEME_IDS)[number];

export interface Theme {
  /** The model pack holding the pieces: files are at `models/<pack>/<piece>.glb`. */
  pack: string;
  /** Floor tiles (1 x 1 units, 0.3 tall), with weights. */
  floor: [piece: string, weight: number][];
  /** Wall pieces (1 wide, 1 tall, facing +z), with weights; `door` goes in the far wall's middle. */
  walls: [piece: string, weight: number][];
  door: string;
  corner: string;
  /** The low barrier on the near side (1 wide). */
  rail: string;
  /** Furniture for the strip round the room (facing +z), with weights. */
  props: [piece: string, weight: number][];
  /** How often a strip cell gets a prop (0-1). */
  propChance: number;
  sky: string;
  /** Hemisphere light colors (sky, ground) and the sun's color. */
  light: { sky: string; ground: string; sun: string; skyIntensity: number; sunIntensity: number };
  /** Small stars in the sky (for space). */
  stars: boolean;
}

export const THEMES: Record<ThemeId, Theme> = {
  'space-station': {
    pack: 'kenney-space-station',
    floor: [
      ['floor-panel', 6],
      ['floor', 3],
      ['floor-detail', 2],
    ],
    walls: [
      ['wall', 5],
      ['wall-window', 3],
      ['wall-banner', 2],
      ['wall-pillar', 1],
    ],
    door: 'wall-door',
    corner: 'wall-corner',
    rail: 'rail',
    props: [
      ['computer-system', 3],
      ['container-wide', 2],
      ['container-tall', 2],
      ['skip', 2],
      ['computer-wide', 2],
      ['display-wall-wide', 1],
      ['table-display-planet', 1],
      ['pipe-ring-colored', 1],
      ['chair', 1],
    ],
    propChance: 0.6,
    sky: '#060818',
    light: {
      sky: '#c4ccff',
      ground: '#2a2440',
      sun: '#ffe9cc',
      skyIntensity: 1.35,
      sunIntensity: 2.1,
    },
    stars: true,
  },
};

export function isThemeId(id: unknown): id is ThemeId {
  return typeof id === 'string' && (THEME_IDS as readonly string[]).includes(id);
}

/** Every piece a theme uses (what to load). */
export function themePieces(theme: Theme): string[] {
  return [
    ...new Set([
      ...theme.floor.map(([p]) => p),
      ...theme.walls.map(([p]) => p),
      theme.door,
      theme.corner,
      theme.rail,
      ...theme.props.map(([p]) => p),
    ]),
  ];
}

/** One piece in the room, in world pixels (x right, y down the screen = toward the camera). */
export interface Placement {
  piece: string;
  /** Center of the piece's footprint. */
  x: number;
  y: number;
  /** Turn about the vertical axis (radians); 0 faces +y (toward the camera). */
  turn: number;
  /** World pixels per model unit. */
  size: number;
  /** Height of the piece's base (world pixels; floors sit below 0 so their tops are at 0). */
  lift: number;
  kind: 'floor' | 'wall' | 'corner' | 'rail' | 'prop';
}

export interface Room {
  placements: Placement[];
  /** The room's floor, in world pixels: the play area plus the strip round it. */
  bounds: { x0: number; y0: number; x1: number; y1: number };
  tile: number;
}

/** Tile size in world pixels: about a sixth of the narrow side, so walls stand taller than a hero. */
export function tileSize(width: number, height: number): number {
  return Math.max(96, Math.min(160, Math.round(Math.min(width, height) / 6)));
}

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weighted(rand: () => number, list: [string, number][]): string {
  const total = list.reduce((n, [, w]) => n + w, 0);
  let r = rand() * total;
  for (const [piece, w] of list) {
    r -= w;
    if (r < 0) return piece;
  }
  return list[list.length - 1]![0];
}

const QUARTER = Math.PI / 2;

/**
 * The room for a play area of `width` x `height` world pixels: the same seed always gives the
 * same room. Walls stand on the left, right and far (top) edges one tile outside the play area;
 * furniture fills that strip; a low rail runs along the near edge.
 */
export function layoutRoom(theme: Theme, width: number, height: number, seed: string): Room {
  const rand = seeded(hashString(`room:${seed}`));
  const T = tileSize(width, height);
  const cols = Math.ceil(width / T) + 2;
  const rows = Math.ceil(height / T) + 2;
  // Center the grid on the play area; the outer ring of tiles is the strip for furniture.
  const x0 = width / 2 - (cols * T) / 2;
  const y0 = height / 2 - (rows * T) / 2;
  const x1 = x0 + cols * T;
  const y1 = y0 + rows * T;
  const placements: Placement[] = [];
  const at = (
    kind: Placement['kind'],
    piece: string,
    x: number,
    y: number,
    turn: number,
    lift = 0,
  ) => placements.push({ kind, piece, x, y, turn, size: T, lift });

  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      at(
        'floor',
        weighted(rand, theme.floor),
        x0 + (c + 0.5) * T,
        y0 + (r + 0.5) * T,
        Math.floor(rand() * 4) * QUARTER,
        -0.3 * T,
      );

  // Walls face into the room: the far wall faces +y (turn 0), the left wall +x, the right -x.
  const doorAt = Math.floor(cols / 2);
  for (let c = 0; c < cols; c++)
    at('wall', c === doorAt ? theme.door : weighted(rand, theme.walls), x0 + (c + 0.5) * T, y0, 0);
  for (let r = 0; r < rows; r++) {
    at('wall', weighted(rand, theme.walls), x0, y0 + (r + 0.5) * T, QUARTER);
    at('wall', weighted(rand, theme.walls), x1, y0 + (r + 0.5) * T, -QUARTER);
  }
  at('corner', theme.corner, x0, y0, 0);
  at('corner', theme.corner, x1, y0, 0);
  for (let c = 0; c < cols; c++) at('rail', theme.rail, x0 + (c + 0.5) * T, y1, Math.PI);

  // Furniture in the strip: the far row and the side columns, facing the play area. The
  // corners of the strip stay empty, and nothing is placed inside the play area.
  const prop = (x: number, y: number, turn: number) => {
    if (rand() < theme.propChance) at('prop', weighted(rand, theme.props), x, y, turn);
  };
  for (let c = 1; c < cols - 1; c++) if (c !== doorAt) prop(x0 + (c + 0.5) * T, y0 + T / 2, 0);
  for (let r = 1; r < rows - 1; r++) {
    prop(x0 + T / 2, y0 + (r + 0.5) * T, QUARTER);
    prop(x1 - T / 2, y0 + (r + 0.5) * T, -QUARTER);
  }
  return { placements, bounds: { x0, y0, x1, y1 }, tile: T };
}
