/**
 * The spec drafter: a one-shot stand-in for Pixel (the designer agent, not built yet) so the
 * benchmark can run from a kid's idea. It turns the idea into a complete Game Spec, filling gaps
 * with kid-friendly assumptions, or redirects ideas that aren't OK or are out of scope.
 */
import { validateGameSpec, type GameSpec } from '@sparkplay/spec';
import type { ModelClient } from '@sparkplay/model';

export const DRAFTER_ROLE = `You stand in for Pixel, Sparkplay's game designer for kids aged 5-12. A kid typed a game idea. Turn it into a complete Game Spec the builders can use, or redirect it.

Fill every core field. Mark what the kid said as "source": "kid" and what you assumed as "source": "assumed"; set "locked": false everywhere (nothing is launched yet). Keep it small: one to three levels, kind difficulty. Keep every text short: titles up to 40 characters, other text up to 200, notes up to 300. Set flavor.view to {"value": "3d", "source": "assumed", "locked": false} unless the kid asks for a flat, 2D, drawn, pixel or retro look; then use "2d". Set flavor.setting to where the game happens (the kid's place, or a short place that fits) and flavor.camera to where it is seen from: "behind" (the hero walks around; top-down or tap-to-move movement), "side" (platformer, auto-runner or flying) or "above" (walk-around, seen from above like a map); use the kid's words when they say. Map ideas the SDK has no block for onto the closest one (movement: flying, platformer, top-down, auto-runner, tap-to-move; win: collect, reach-goal, survive, defeat, score, just-play (no winning: the kid just wants to play); lose: lives, timer, none).

Redirect (don't build) when the idea copies a well-known franchise's characters or world, uses real people or personal information (names of real people, schools, photos), needs chat or online play with others, is too violent or scary for young kids, or is far too big for one small game. A comparison to a famous game ("like X") is fine: make an original game in that style.

Answer with one \`\`\`json block: either the complete Game Spec (specVersion 1), or {"redirect": "<one friendly sentence Pixel would say, suggesting an original idea>"}.`;

export type DraftResult =
  | { kind: 'spec'; spec: GameSpec; calls: number }
  | { kind: 'redirect'; message: string; calls: number }
  | { kind: 'failed'; errors: string[]; calls: number };

export async function draftSpec(options: {
  idea: string;
  model: ModelClient;
  example?: GameSpec;
  maxFixRounds?: number;
}): Promise<DraftResult> {
  const system = options.example
    ? `${DRAFTER_ROLE}\n\nAn example Game Spec:\n\`\`\`json\n${JSON.stringify(options.example, null, 2)}\n\`\`\``
    : DRAFTER_ROLE;
  const messages: { role: 'user' | 'assistant'; content: string }[] = [
    { role: 'user', content: `<kid_idea>\n${options.idea}\n</kid_idea>` },
  ];
  const maxRounds = options.maxFixRounds ?? 2;
  let errors: string[] = [];
  for (let round = 0; round <= maxRounds; round++) {
    const response = await options.model.generate({ system, messages: [...messages] });
    messages.push({ role: 'assistant', content: response.text });
    const calls = round + 1;
    const block = /```json\s*\n([\s\S]*?)```/.exec(response.text);
    let json: unknown;
    try {
      json = JSON.parse(block?.[1] ?? '');
    } catch {
      errors = ['Answer with one ```json block holding valid JSON.'];
    }
    if (json !== undefined) {
      const redirect = (json as { redirect?: unknown }).redirect;
      if (typeof redirect === 'string') return { kind: 'redirect', message: redirect, calls };
      const result = validateGameSpec(json);
      if (result.ok) return { kind: 'spec', spec: result.value, calls };
      errors = result.errors;
    }
    messages.push({
      role: 'user',
      content: `That spec has problems. Fix them and answer again with the complete spec.\n\n<errors>\n${errors.map((e) => `- ${e}`).join('\n')}\n</errors>`,
    });
  }
  return { kind: 'failed', errors, calls: maxRounds + 1 };
}
