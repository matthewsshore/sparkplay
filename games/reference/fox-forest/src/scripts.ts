/** Fox Forest's custom logic: a cheer when a slime is stomped. */
import type { ScriptFn } from '@sparkplay/sdk';

export const scripts: Record<string, ScriptFn> = {
  /** Hooked to defeating a slime. */
  boing: (context) => {
    context.say('Boing!', 1);
  },
};
