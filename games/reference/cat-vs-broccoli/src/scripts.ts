/** Cat vs. Broccoli's custom logic: the kid's idea "the broccoli say 'eat me!' in a funny voice". */
import type { ScriptFn } from '@sparkplay/sdk';

export const scripts: Record<string, ScriptFn> = {
  /** Hooked to "every 8 seconds" while broccoli are around. */
  broccoliSaysEatMe: (context) => {
    if (context.entities('broccoli').length === 0) return;
    context.say('Eat me! Eat me!', 1.5);
    context.playSound('eat-me');
  },
};
