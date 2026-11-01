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

// Reset by the "start" hook, so playing again starts from 0.
let streak = 0;

export const scripts: Record<string, ScriptFn> = {
  /** Hooked to "start" and "life-lost": the streak starts over. */
  resetStreak: () => {
    streak = 0;
  },

  /** Hooked to collecting a star: every 10th star in a row, a rainbow puffs up from the dragon. */
  sneezeRainbow: (context) => {
    streak++;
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
