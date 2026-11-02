/**
 * A keyword stand-in for the edit classifier's model, so post-launch edits work with no key.
 * It turns a request into a proposed spec (or says "new game" / "flag"), then the real,
 * deterministic `classifyEdit` decides minor / extension / new game and measures drift.
 */
import type { EditClassification, EditClassifier } from '@sparkplay/pixel';
import { classifyEdit, type GameSpec } from '@sparkplay/spec';

const NEW_GAME =
  /\b(racing|different game|new game|whole new|instead of (a|an) [a-z]+ game)\b|\bmake it (a|an) [a-z]+ game\b/i;
const FLAG =
  /\b(blood|gun|kill|knife|gore|real name|my school|my teacher|mario|pokemon|minecraft|sonic)\b/i;
const MOVES: [RegExp, GameSpec['core']['movement']['value']][] = [
  [/\b(walk|jump)s?\b/i, 'platformer'],
  [/\bfl(y|ies)\b/i, 'flying'],
];

const kid = <T>(value: T) => ({ value, source: 'kid' as const, locked: false });

/** The proposed spec for a request (undefined when nothing it understands changes). */
export function proposeChange(current: GameSpec, request: string): GameSpec | undefined {
  const next = structuredClone(current);
  const text = request.toLowerCase();
  let changed = false;

  const lives = /\b(\d{1,2})\s+lives\b/.exec(text);
  if (lives && next.core.lose.value.type === 'lives') {
    next.core.lose = {
      ...next.core.lose,
      value: { ...next.core.lose.value, lives: Math.min(10, Math.max(1, Number(lives[1]))) },
    };
    changed = true;
  }
  const music =
    /\b(spooky|happy|calm|fast|silly|epic|dreamy)\b.*\bmusic\b|\bmusic\b.*\b(spooky|happy|calm|fast|silly|epic|dreamy)\b/.exec(
      text,
    );
  if (music) {
    next.flavor.music = kid(`${music[1] ?? music[2]}`);
    changed = true;
  }
  if (/\b(harder|more difficult)\b/.test(text)) {
    next.flavor.difficulty = kid('hard');
    changed = true;
  } else if (/\b(easier)\b/.test(text)) {
    next.flavor.difficulty = kid('easy');
    changed = true;
  }
  const enemy = /\badd (?:a|an|some) ([a-z]+)\b/.exec(text);
  if (enemy) {
    const name = enemy[1]!.replace(/s$/, '');
    const enemies = next.flavor.enemies?.value ?? [];
    if (!enemies.some((e) => e.name === name)) {
      next.flavor.enemies = kid([...enemies, { name, behavior: 'patrol' as const }]);
      changed = true;
    }
  }
  const color = /\b(red|blue|green|purple|pink|orange|yellow|gold)\b/.exec(text);
  if (color && /\b(hero|dragon|cat|player|color|colour)\b/.test(text)) {
    next.core.hero = { ...next.core.hero, look: kid(`${color[1]}`) };
    changed = true;
  }
  for (const [re, movement] of MOVES)
    if (re.test(text) && next.core.movement.value !== movement) {
      next.core.movement = { ...next.core.movement, value: movement };
      changed = true;
    }
  return changed ? next : undefined;
}

export function devEditClassifier(): EditClassifier {
  return ({ launch, current, request }) => {
    let result: EditClassification;
    if (FLAG.test(request))
      result = {
        category: 'flagged',
        summary: "That isn't something we can add to a kids' game.",
        reasons: ['Matched a word the dev classifier flags.'],
        drift: 0,
      };
    else if (NEW_GAME.test(request))
      result = {
        category: 'new-game',
        summary: 'That would be a different game.',
        reasons: ['The request describes a different game.'],
        drift: 1,
      };
    else {
      const proposed = proposeChange(current, request);
      if (!proposed)
        result = {
          category: 'flagged',
          summary: "I'm not sure how to change that yet.",
          reasons: ['The dev classifier did not understand the request.'],
          drift: 0,
        };
      else {
        const edit = classifyEdit(launch, current, proposed);
        result = {
          category: edit.category,
          summary: edit.changes.map((c) => c.description).join('; ') || 'A small change.',
          reasons: edit.reasons,
          proposed,
          drift: edit.drift,
        };
      }
    }
    return Promise.resolve(result);
  };
}
