/** Small helpers that turn a game's plan into words for kid screens. */
import type { GameSpec } from '@sparkplay/spec';

/** "a dragon that flies" -> "dragon" (for "Drawing the dragon", "Make the dragon purple"). */
export function heroWord(role: string | undefined): string | undefined {
  if (!role) return undefined;
  const noun = role
    .replace(/^(a|an|the|my)\s+/i, '')
    .split(/\s+(?:that|who|which|with|and|in|on)\s+/i)[0]!
    .trim();
  return noun.split(/\s+/).length <= 3 && noun.length <= 24 ? noun : undefined;
}

/**
 * Tap-to-ask change ideas for a launched game, chosen to be small changes that fit the game
 * (a new color, music, a new creature, more lives).
 */
export function tweakSuggestions(spec: GameSpec): string[] {
  const hero = heroWord(spec.core.hero.role.value) ?? 'hero';
  const look = spec.core.hero.look?.value.toLowerCase() ?? '';
  const out = [`Make the ${hero} ${look.includes('purple') ? 'pink' : 'purple'}`];
  out.push(
    spec.flavor.music?.value.toLowerCase().includes('spooky') ? 'Happy music' : 'Spooky music',
  );
  const taken = new Set(
    [...(spec.flavor.enemies?.value ?? []), ...(spec.flavor.hazards?.value ?? [])].map((x) =>
      x.name.toLowerCase(),
    ),
  );
  const creature = ['owl', 'bat', 'bee', 'crab'].find((c) => !taken.has(c));
  if (creature) out.push(`Add ${/^[aeiou]/.test(creature) ? 'an' : 'a'} ${creature}`);
  const lose = spec.core.lose.value;
  if (lose.type === 'lives' && lose.lives < 5) out.push('Give me 5 lives');
  return out.slice(0, 4);
}
