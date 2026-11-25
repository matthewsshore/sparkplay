/**
 * The look of a 3D world: one description (`display.look`, set by the platform from the kid's
 * picture), resolved here into the numbers every view draws with (the game, card pictures, the
 * judge's screenshots), so everything matches. Plain code, no drawing: `applyLook` in
 * `world-look-apply.ts` puts a resolved look on a three.js scene.
 *
 * Layers, in order: the recipe for the kind of light (day, golden hour, night, underwater, space,
 * indoors), then the world's own colors, then the device's limits (a browser drawing without a GPU
 * skips the costly effects). One rule always holds: the hero is easy to see (`MIN_HERO_LIGHT`), at
 * night too.
 *
 * The day recipe follows Tyler's Hometown Pals (`scripts/util/lighting.gd`): a warm sun high and to
 * the side, a soft sky-blue fill in the shade from a fixed color (not light gathered from the sky,
 * so every browser draws it the same), filmic colors a little richer than drawn, a touch of glow,
 * and far things fading into the horizon color.
 */
import type { GameMood, Look, LookLight } from '@sparkplay/spec';

/** A kind of light's starting values. */
export interface LookRecipe {
  sun: { color: string; intensity: number; elevation: number; azimuth: number };
  fill: { color: string; intensity: number };
  sky: { top: string; horizon: string; tintAmount: number };
  /** Far haze: its color, and where it starts and is full (in camera distances); null for none. */
  fog: { color: string; near: number; far: number } | null;
  glow: number;
  saturation: number;
  exposure: number;
  grass: string;
  path: string;
}

export const LOOK_RECIPES: Readonly<Record<LookLight, LookRecipe>> = {
  day: {
    sun: { color: '#fff1da', intensity: 2.4, elevation: 50, azimuth: -35 },
    fill: { color: '#c9dcff', intensity: 1.15 },
    sky: { top: '#3f8ee0', horizon: '#cfe6f5', tintAmount: 0.12 },
    fog: { color: '#d3e6f3', near: 1.1, far: 3.4 },
    glow: 0.3,
    saturation: 1.08,
    exposure: 1,
    grass: '#5fa84a',
    path: '#cdb385',
  },
  golden: {
    sun: { color: '#ffb36b', intensity: 2.3, elevation: 26, azimuth: -60 },
    fill: { color: '#a898e0', intensity: 1.3 },
    sky: { top: '#5a7ad0', horizon: '#ffcf9a', tintAmount: 0.2 },
    fog: { color: '#f6cfa6', near: 1, far: 3.2 },
    glow: 0.4,
    saturation: 1.1,
    exposure: 1,
    grass: '#8db457',
    path: '#dcb880',
  },
  night: {
    sun: { color: '#b8c8ff', intensity: 0.9, elevation: 40, azimuth: -25 },
    fill: { color: '#6070c8', intensity: 1.6 },
    sky: { top: '#0e1440', horizon: '#3a3f80', tintAmount: 0.3 },
    fog: { color: '#1a2050', near: 0.9, far: 2.8 },
    glow: 0.65,
    saturation: 1.05,
    exposure: 1.05,
    grass: '#4a8a70',
    path: '#8a8aaa',
  },
  underwater: {
    sun: { color: '#bdf2ff', intensity: 1.6, elevation: 75, azimuth: -10 },
    fill: { color: '#3fb0c8', intensity: 1.2 },
    sky: { top: '#0f6a9a', horizon: '#5fd0e0', tintAmount: 0.25 },
    fog: { color: '#2f9ab0', near: 0.6, far: 2.4 },
    glow: 0.35,
    saturation: 1.05,
    exposure: 1,
    grass: '#e8d6a0',
    path: '#f3e4b8',
  },
  space: {
    sun: { color: '#ffffff', intensity: 2.6, elevation: 35, azimuth: -40 },
    fill: { color: '#7a80c0', intensity: 1.2 },
    sky: { top: '#05061a', horizon: '#1a1f4a', tintAmount: 0.4 },
    fog: null,
    glow: 0.6,
    saturation: 1.08,
    exposure: 1,
    grass: '#8a8fa8',
    path: '#b0b4c8',
  },
  indoor: {
    sun: { color: '#fff1da', intensity: 1.4, elevation: 60, azimuth: -30 },
    fill: { color: '#ffe9d0', intensity: 1.3 },
    sky: { top: '#f2e6d8', horizon: '#fff6ea', tintAmount: 0 },
    fog: null,
    glow: 0.15,
    saturation: 1.05,
    exposure: 1,
    grass: '#c9a87a',
    path: '#e6d2b0',
  },
};

/** The kind of light each older mood means (games made before looks keep their feel). */
export const MOOD_LIGHT: Readonly<Record<GameMood, LookLight>> = {
  bright: 'day',
  cozy: 'golden',
  adventure: 'day',
  spooky: 'night',
  calm: 'day',
  silly: 'day',
  space: 'space',
};

/** Where the view draws: a GPU, or a browser drawing without one (QA's headless browser). */
export type DeviceTier = 'gpu' | 'software';

export interface ResolvedLook extends LookRecipe {
  light: LookLight;
  /** Asset slots drawn glowing. */
  glowing: ReadonlySet<string>;
  /** Effects the device can afford. */
  effects: { bloom: boolean; softShadows: boolean; shadows: boolean };
}

/**
 * How lit a plain white thing facing the camera is (0 = black): the fill plus the sun's share,
 * weighted by how bright their colors are.
 */
export function heroLight(look: Pick<LookRecipe, 'sun' | 'fill'>): number {
  const sunShare = Math.sin((look.sun.elevation * Math.PI) / 180) * 0.6 + 0.2;
  return (
    look.fill.intensity * luminance(look.fill.color) +
    look.sun.intensity * sunShare * luminance(look.sun.color)
  );
}

/** The least `heroLight` any look may have: kids always see their hero, at night too. */
export const MIN_HERO_LIGHT = 1.5;

/** A world's look, from its description (or older mood), for a device. */
export function resolveLook(
  display: { look?: Look | undefined; mood?: GameMood | undefined } | undefined,
  tier: DeviceTier = 'gpu',
): ResolvedLook {
  const look = display?.look;
  const light: LookLight =
    look?.light ?? (display?.mood ? MOOD_LIGHT[display.mood] : undefined) ?? 'day';
  const recipe = LOOK_RECIPES[light];
  const colors = look?.colors ?? {};
  const resolved: ResolvedLook = {
    light,
    sun: { ...recipe.sun, color: colors.sun ?? recipe.sun.color },
    fill: { ...recipe.fill, color: colors.fill ?? recipe.fill.color },
    sky: {
      ...recipe.sky,
      top: colors.sky ?? recipe.sky.top,
      horizon: colors.horizon ?? recipe.sky.horizon,
    },
    fog: recipe.fog && { ...recipe.fog, color: colors.fog ?? recipe.fog.color },
    glow: look?.glow ?? recipe.glow,
    saturation: look?.saturation ?? recipe.saturation,
    exposure: recipe.exposure,
    grass: colors.grass ?? recipe.grass,
    path: colors.path ?? recipe.path,
    glowing: new Set(look?.glowing ?? []),
    effects: {
      bloom: tier === 'gpu' && (look?.glow ?? recipe.glow) > 0,
      softShadows: tier === 'gpu',
      // Shadows draw the scene twice: a device without a GPU (QA's software renderer) skips them.
      shadows: tier === 'gpu',
    },
  };
  // The visibility rule: too dark a world gets more fill until the hero is easy to see.
  const lit = heroLight(resolved);
  if (lit < MIN_HERO_LIGHT) {
    const fillShare = resolved.fill.intensity * luminance(resolved.fill.color);
    const needed = MIN_HERO_LIGHT - (lit - fillShare);
    resolved.fill.intensity = needed / Math.max(0.05, luminance(resolved.fill.color));
  }
  return resolved;
}

/** Relative brightness of a `#rrggbb` color (0-1). */
export function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
