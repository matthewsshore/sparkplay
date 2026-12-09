/**
 * Dragon Star Dash's only custom logic: the kid's idea "the dragon sneezes rainbows when it
 * gets 10 stars in a row". Everything else (flying, stars, clouds, lives, winning) is SDK
 * blocks in manifest.json.
 */
import type { ScriptFn } from '@sparkplay/sdk';

/** Stars in a row (without losing a life) for each rainbow sneeze. */
export const STARS_PER_RAINBOW = 10;
/** How long a rainbow floats before it disappears, in game seconds. */
export const RAINBOW_SECONDS = 1.5;

export const scripts: Record<string, ScriptFn> = {
  flood: (context) => {
    for (let i = 0; i < 20; i++) context.spawn('rainbow', 360, 640);
  },
  /** Hooked to "life-lost": the streak starts over. (context.state starts empty each play.) */
  resetStreak: (context) => {
    context.state.streak = 0;
  },

  /** Hooked to collecting a star: every 10th star in a row, a rainbow puffs up from the dragon. */
  sneezeRainbow: (context) => {
    const streak = Number(context.state.streak ?? 0) + 1;
    context.state.streak = streak;
    if (streak % STARS_PER_RAINBOW !== 0) return;
    const dragon = context.player;
    if (!dragon) return;
    const rainbow = context.spawn('rainbow', dragon.x, dragon.y - dragon.height);
    context.setVelocity(rainbow, 0, -120);
    context.timers.after(RAINBOW_SECONDS, (c) => {
      c.despawn(rainbow);
    });
  },
};
