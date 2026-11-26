/**
 * The game's name, which the kid gives it while it builds (the title card). Pixel's ideas are made
 * in plain code from the plan's words, which Pixel has already checked; a name the kid types or
 * says is turned down if it has personal details in it, then gets one quick check
 * (`checkGameName`).
 */
import { removePersonalInfo } from './personal-info.js';
import type { TextModel } from './pixel.js';

/** A game's name fits the spec's title (at most 40 characters). */
export const GAME_NAME_MAX = 40;

export interface GameNameCheck {
  ok: boolean;
  /** The name to use: the kid's own, trimmed. Empty when it isn't ok. */
  name: string;
}

const NAME_CHECK = `You check the name a child (aged 5-12) gave the game they made. Answer only with JSON: {"ok": true|false}.
ok is true when the name is kind and fit for a children's game: no rude words, violence, scary or adult themes, no real people, celebrities or anyone's full name, no famous characters, brands or franchises, no personal details (addresses, schools, phone numbers). Silly and made-up names are fine.`;

/** True only for a JSON answer that says `"ok": true`. */
function answeredOk(text: string): boolean {
  const match = /\{[\s\S]*\}/.exec(text);
  try {
    return match ? (JSON.parse(match[0]) as { ok?: unknown }).ok === true : false;
  } catch {
    return false;
  }
}

/** Is the kid's name for their game fine to show? When the check can't decide, it says no. */
export async function checkGameName(model: TextModel, name: string): Promise<GameNameCheck> {
  const { text, found } = removePersonalInfo(name.trim());
  const cleaned = text.slice(0, GAME_NAME_MAX).trim();
  // A name with personal details in it is asked for again, not shown with a gap.
  if (cleaned === '' || found.length > 0) return { ok: false, name: '' };
  const response = await model.generate({
    system: NAME_CHECK,
    messages: [{ role: 'user', content: cleaned }],
  });
  return answeredOk(response.text) ? { ok: true, name: cleaned } : { ok: false, name: '' };
}

/** "fox in the forest" -> "Fox in the Forest" (small words stay small, except the first). */
function titleCase(words: string): string {
  const small = new Set(['a', 'an', 'the', 'in', 'on', 'of', 'and', 'at', 'to']);
  return words
    .split(' ')
    .map((w, i) =>
      i > 0 && small.has(w.toLowerCase())
        ? w.toLowerCase()
        : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(' ');
}

/** "a coral reef under the sea" -> "coral reef"; long or empty words give undefined. */
function shortNoun(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const noun = text
    .trim()
    .replace(/^(a|an|the|my|some)\s+/i, '')
    .split(/\s+(?:that|who|which|with|and|in|on|under|of|where)\s+/i)[0]!
    .trim();
  return noun && noun.split(/\s+/).length <= 3 && noun.length <= 20 ? noun : undefined;
}

/**
 * Up to three names for the game from its plan: Pixel's own title first, then names made from
 * the hero, the place and the thing to collect. All from words Pixel has already checked.
 */
export function gameNameIdeas(plan: {
  title?: string | undefined;
  hero?: string | undefined;
  /** Where the game happens, as a phrase ("in the forest"; a place card's own words). */
  placeIn?: string | undefined;
  /** Or as a noun ("candy hills"), when there's no phrase. */
  place?: string | undefined;
  collect?: string | undefined;
}): string[] {
  const hero = shortNoun(plan.hero);
  const place = shortNoun(plan.place);
  const collect = shortNoun(plan.collect);
  const ideas = [
    plan.title,
    hero && plan.placeIn && titleCase(`${hero} ${plan.placeIn}`),
    hero && !plan.placeIn && place && `The ${titleCase(hero)} of the ${titleCase(place)}`,
    hero && `${titleCase(hero)} Adventure`,
    collect && `The Great ${titleCase(collect)} Hunt`,
    place && !plan.placeIn && `${titleCase(place)} Quest`,
  ]
    .filter((x): x is string => typeof x === 'string' && x.trim() !== '')
    .map((x) => x.trim().replace(/\s+/g, ' '))
    .filter((x) => x.length <= GAME_NAME_MAX);
  return [...new Set(ideas)].slice(0, 3);
}
