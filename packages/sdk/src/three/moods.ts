/**
 * Moods for 3D games (`display.mood`): one look for everything in a game, whatever it's made of
 * (library models, generated characters, placeholder shapes), so it reads as one game. A mood
 * sets the light (sky, ground and sun colors and strength) and tints the sky and fog. Its outline
 * color is drawn only by views without the film look (pixel art; launches are lit instead). A
 * game without a mood keeps the plain look.
 */
import type { GameMood } from '@sparkplay/spec';

export interface MoodLook {
  /** Hemisphere light: color from above, color from below, strength. */
  sky: string;
  ground: string;
  skyLight: number;
  /** The sun: color and strength. */
  sun: string;
  sunLight: number;
  /** The sky and fog are mixed this much (0..1) toward this color. */
  tint: string;
  tintAmount: number;
  /** Outline color round characters and things, or null for none. */
  outline: string | null;
}

/** The look without a mood: the light every 3D game had before moods. */
export const PLAIN_LOOK: MoodLook = {
  sky: '#ffffff',
  ground: '#445566',
  skyLight: 1.6,
  sun: '#ffffff',
  sunLight: 2.2,
  tint: '#ffffff',
  tintAmount: 0,
  outline: null,
};

export const MOOD_LOOKS: Readonly<Record<GameMood, MoodLook>> = {
  bright: { ...PLAIN_LOOK, skyLight: 1.7, outline: '#2b2a4a' },
  cozy: {
    sky: '#ffe6c2',
    ground: '#7a5a3a',
    skyLight: 1.5,
    sun: '#ffc98a',
    sunLight: 2.1,
    tint: '#ffb46b',
    tintAmount: 0.22,
    outline: '#4a2f22',
  },
  adventure: {
    sky: '#fff6e0',
    ground: '#4f5d44',
    skyLight: 1.5,
    sun: '#fff0c8',
    sunLight: 2.5,
    tint: '#ffd9a0',
    tintAmount: 0.1,
    outline: '#2a2433',
  },
  spooky: {
    sky: '#9d8ae0',
    ground: '#1d1530',
    skyLight: 1.05,
    sun: '#c2b2ff',
    sunLight: 1.2,
    tint: '#2a1f4d',
    tintAmount: 0.55,
    outline: '#0e0a1a',
  },
  calm: {
    sky: '#eaf6ff',
    ground: '#6d8a9a',
    skyLight: 1.75,
    sun: '#fffaf0',
    sunLight: 1.7,
    tint: '#bfe3ff',
    tintAmount: 0.18,
    outline: '#33475a',
  },
  silly: {
    sky: '#ffffff',
    ground: '#a070c0',
    skyLight: 1.8,
    sun: '#fff6fb',
    sunLight: 2.2,
    tint: '#ff9ad5',
    tintAmount: 0.14,
    outline: '#3a1f4a',
  },
  space: {
    sky: '#a9bbff',
    ground: '#1a1f4a',
    skyLight: 1.25,
    sun: '#dfe6ff',
    sunLight: 2.0,
    tint: '#0b1030',
    tintAmount: 0.6,
    outline: '#070a1f',
  },
};

/** The look for a game's mood (the plain look without one). */
export function moodLook(mood: GameMood | undefined): MoodLook {
  return mood ? MOOD_LOOKS[mood] : PLAIN_LOOK;
}

/** A `#rrggbb` color mixed `amount` (0..1) toward another. */
export function mixColor(from: string, to: string, amount: number): string {
  const parse = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const a = parse(from);
  const b = parse(to);
  if ([...a, ...b].some(Number.isNaN)) return from;
  const t = Math.min(1, Math.max(0, amount));
  return `#${a
    .map((v, i) => Math.round(v + (b[i]! - v) * t))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}
