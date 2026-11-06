/** Meadow Hop 3D's custom logic: a cheer when a blob is stomped. */
import type { ScriptFn } from '@sparkplay/sdk';

export const scripts: Record<string, ScriptFn> = {
  /** Hooked to defeating a blob. */
  boing: (context) => {
    context.say('Boing!', 1);
  },
};
