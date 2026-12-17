/**
 * The look the kid asked for wins (ROADMAP A6): their words for the light and the colors of
 * the sky and the ground (`specKidLook` in `packages/spec`) are written into the manifest last,
 * over the coder's colors, the Director's mood, a theme's sky and the look read from a world's
 * picture. 3D games get them in `display.look` (the SDK draws the sky in `colors.sky` when it is
 * set); flat games get the background's color.
 */
import {
  LIGHT_SKIES,
  isEmptyKidLook,
  kidLookOf,
  lookTextsOf,
  type GameManifest,
  type GameSpec,
  type KidLook,
  type Look,
} from '@sparkplay/spec';

/** The look the kid asked for in a plan, and in any later words (an edit request). */
export function askedLook(
  spec: Parameters<typeof lookTextsOf>[0] | undefined,
  more: readonly string[] = [],
): KidLook {
  return kidLookOf([...(spec ? lookTextsOf(spec) : []), ...more]);
}

/** The manifest drawn the way the kid asked: their light and colors over every default. */
export function withKidLook(
  manifest: GameManifest,
  spec: GameSpec | undefined,
  more: readonly string[] = [],
): GameManifest {
  return withAskedLook(manifest, askedLook(spec, more));
}

export function withAskedLook(manifest: GameManifest, asked: KidLook): GameManifest {
  if (isEmptyKidLook(asked)) return manifest;
  // A light without a color: the sky of that light (a night sky is dark blue).
  const sky = asked.sky ?? (asked.light ? LIGHT_SKIES[asked.light] : undefined);
  const display: NonNullable<GameManifest['display']> = { ...manifest.display };
  if (sky) display.backgroundColor = sky.color;
  if (display.view === '3d') {
    const colors: NonNullable<Look['colors']> = { ...display.look?.colors };
    if (sky) {
      colors.sky = sky.color;
      colors.horizon = sky.horizon;
      colors.fog = sky.horizon;
    }
    if (asked.ground) colors.grass = asked.ground.color;
    display.look = {
      ...display.look,
      ...(asked.light && { light: asked.light }),
      ...(Object.keys(colors).length > 0 && { colors }),
    };
    return { ...manifest, display };
  }
  // A flat game: the first background layer is what the kid sees behind the game.
  if (!sky) return { ...manifest, display };
  const first = new Set(
    manifest.scenes.map((s) => s.background?.[0]?.slot).filter((s): s is string => Boolean(s)),
  );
  const assets = { ...manifest.assets };
  for (const slot of first) {
    const def = assets[slot];
    if (def?.kind !== 'background') continue;
    assets[slot] = {
      ...def,
      placeholder: { shape: def.placeholder?.shape ?? 'rect', color: sky.color },
    };
  }
  return { ...manifest, display, assets };
}
