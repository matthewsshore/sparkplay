/**
 * A scripted stand-in for Pixel's model, so the app works end to end with no key and no cost.
 * It answers in Pixel's real format (reply + spec patch), guessing from simple keywords:
 *
 * 1. The first message becomes the hero and the world; the kind of game is guessed from its words.
 * 2. The next message fills what to collect, what to avoid, win and lose, and a title.
 * 3. After that it acknowledges. Each reply asks what the plan check says is next (the talk-first
 *    journey): the look, a picture of the hero or world, and so on, which the app's galleries and
 *    picture rounds answer.
 *
 * It also redirects a few obviously violent words, to show the safety path.
 */
import { JOURNEY_QUESTIONS, nextJourneyStep, type TextModel } from '@sparkplay/pixel';
import { applyPatch, cameraFor, type GameSpecDraft, type PatchOp } from '@sparkplay/spec';

const kid = (value: unknown) => ({ value, source: 'kid', locked: false });
const assumed = (value: unknown) => ({ value, source: 'assumed', locked: false });

const MOVEMENTS: [RegExp, string][] = [
  [/\b(fl(y|ies|ying)|wings?|birds?|dragons?|planes?|rockets?|space|sky)\b/i, 'flying'],
  [/\b(jump(s|ing)?|platforms?|climb(s|ing)?|hop(s|ping)?)\b/i, 'platformer'],
  [/\b(run(s|ning)?|runner|race|racing|dash)\b/i, 'auto-runner'],
  [/\b(tap where|point(ing)? to|wherever i tap)\b/i, 'tap-to-move'],
];
const CONTROLS: Record<string, string> = {
  flying: 'tap',
  platformer: 'buttons',
  'auto-runner': 'tap',
  'tap-to-move': 'tap',
  'top-down': 'drag',
};
/**
 * A place for the game from the kid's words (space games go to the space station). Marked as the
 * kid's, since the scripted model never asks and a plan needs the kid's place to be ready.
 */
const placeFor = (said: string) =>
  /\b(space|rocket|astronaut|aliens?|stations?|planets?)\b/i.test(said)
    ? 'a big space station'
    : 'a sunny meadow';
/** The looks a kid can say ("cartoon", "made of clay", "blocks"). */
const LOOKS: [RegExp, string][] = [
  [/\bcartoon\b/i, 'cartoon'],
  [/\b(toys?|clay)\b/i, 'toy'],
  [/\bblock(s|y)?\b/i, 'blocky'],
];
const UNSAFE = /\b(blood|gun|guns|kill|killing|knife|gore)\b/i;

function lastTag(text: string, tag: string): string {
  const matches = [...text.matchAll(new RegExp(`<${tag}>\\n?([\\s\\S]*?)\\n?</${tag}>`, 'g'))];
  return matches.at(-1)?.[1]?.trim() ?? '';
}

const clean = (word: string) =>
  word
    .toLowerCase()
    .replace(/[^a-z -]/g, '')
    .trim();
const singular = (word: string) =>
  word.length > 4 && word.endsWith('ies')
    ? `${word.slice(0, -3)}y`
    : word.length > 3 && word.endsWith('s') && !word.endsWith('ss')
      ? word.slice(0, -1)
      : word;
const plural = (word: string) =>
  /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : word.endsWith('s') ? word : `${word}s`;
const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

function guess(text: string, pattern: RegExp, fallback: string): string {
  const word = pattern.exec(text)?.[1];
  const value = word ? singular(clean(word)) : '';
  return value.length >= 2 && value.length <= 30 ? value : fallback;
}

/**
 * What to ask next once this answer's changes are in: the journey's next step (pictures of a
 * hero or world the kid named are drawn for them to pick).
 */
function nextQuestion(message: string, patch: readonly object[] = []): string {
  if (lastTag(message, 'game_plan_check').startsWith('READY'))
    return "I think I have what I need! Let's see the plan!";
  let draft: GameSpecDraft;
  try {
    draft = applyPatch(
      JSON.parse(lastTag(message, 'spec_draft') || '{}') as GameSpecDraft,
      patch as PatchOp[],
    );
  } catch {
    return 'What else?';
  }
  const next = nextJourneyStep(draft);
  if (!next) return "I think I have what I need! Let's see the plan!";
  if (next.named)
    return next.card ? 'Let me show you, is this right?' : "I'll draw it for you to pick!";
  return JOURNEY_QUESTIONS[next.id];
}

function answer(o: object): { text: string } {
  return { text: `\`\`\`json\n${JSON.stringify(o)}\n\`\`\`` };
}

export function devPixelModel(): TextModel {
  return {
    generate(request) {
      const last = request.messages.at(-1)?.content ?? '';
      // A fix round ("That answer has problems"): the dev model's patches are always valid, so
      // answer with an empty patch rather than loop.
      if (!last.includes('<spec_draft>'))
        return Promise.resolve(answer({ reply: 'Okay! What else?', patch: [], safety: 'ok' }));
      const draft = JSON.parse(lastTag(last, 'spec_draft') || '{}') as {
        core?: {
          hero?: unknown;
          win?: unknown;
          movement?: { value?: string; source?: string };
          goal?: unknown;
        };
      };
      const said = lastTag(last, 'kid');

      if (UNSAFE.test(said))
        return Promise.resolve(
          answer({
            reply:
              "Let's keep it friendly! How about your hero zaps things with bubbles instead? What should they collect?",
            choices: ['Bubbles', 'Stars'],
            patch: [],
            safety: 'redirect',
            safetyNote: 'Violent words; offered a gentle version.',
          }),
        );

      // "a flying game": how the hero moves, then ask who the hero is.
      const gameType = /^an?\s+(flying|jumping|racing|running)\s+game\b/i.exec(said.trim());
      if (!draft.core?.hero && !draft.core?.movement && gameType) {
        const types: Record<string, string> = {
          flying: 'flying',
          jumping: 'platformer',
          racing: 'auto-runner',
          running: 'auto-runner',
        };
        const movement = types[gameType[1]!.toLowerCase()] ?? 'top-down';
        return Promise.resolve(
          answer({
            reply: 'Fun! Who is the hero?',
            choices:
              movement === 'flying'
                ? ['A dragon', 'A bird', 'A rocket']
                : ['A bunny', 'A robot', 'A cat'],
            patch: [
              { op: 'add', path: '/core/movement', value: kid(movement) },
              { op: 'add', path: '/flavor/camera', value: assumed(cameraFor(movement)) },
              { op: 'add', path: '/core/controls', value: assumed(CONTROLS[movement]) },
            ],
            safety: 'ok',
          }),
        );
      }

      if (!draft.core?.hero) {
        const guessed = MOVEMENTS.find(([re]) => re.test(said))?.[1];
        const movement = draft.core?.movement?.value ?? guessed ?? 'top-down';
        const role = said.slice(0, 190) || 'a brave little hero';
        // The kind of game is the kid's when their words say it; otherwise it's still asked.
        const moves = draft.core?.movement
          ? []
          : [
              {
                op: 'add',
                path: '/core/movement',
                value: guessed ? kid(movement) : assumed(movement),
              },
            ];
        const patch = [
          { op: 'add', path: '/core/hero', value: { role: kid(role) } },
          { op: 'add', path: '/core/goal', value: assumed(`explore and collect things`) },
          { op: 'add', path: '/flavor/setting', value: kid(placeFor(said)) },
          ...moves,
          { op: 'add', path: '/flavor/camera', value: assumed(cameraFor(movement)) },
          { op: 'add', path: '/core/controls', value: assumed(CONTROLS[movement]) },
        ];
        return Promise.resolve(
          answer({
            reply: `Ooh, I love it! ${nextQuestion(last, patch)}`,
            patch,
            safety: 'ok',
          }),
        );
      }

      // A hero carried over from another game, but no way to move yet.
      if (!draft.core.movement) {
        const moves: [RegExp, string][] = [
          ...MOVEMENTS,
          [/\b(fly|flying)\b/i, 'flying'],
          [/\b(jump|jumping)\b/i, 'platformer'],
          [/\b(run|running|racing|race)\b/i, 'auto-runner'],
        ];
        const movement = moves.find(([re]) => re.test(said))?.[1];
        if (!movement)
          return Promise.resolve(
            answer({
              reply: 'How should your hero move?',
              choices: ['Fly', 'Jump', 'Run'],
              patch: [],
              safety: 'ok',
            }),
          );
        return Promise.resolve(
          answer({
            reply: 'Cool! What should your hero collect?',
            choices: ['Stars', 'Coins', 'Gems'],
            patch: [
              { op: 'add', path: '/core/movement', value: kid(movement) },
              { op: 'add', path: '/flavor/camera', value: assumed(cameraFor(movement)) },
              { op: 'add', path: '/core/controls', value: assumed(CONTROLS[movement]) },
              { op: 'add', path: '/core/goal', value: assumed('explore and collect things') },
              { op: 'add', path: '/flavor/setting', value: kid(placeFor(said)) },
            ],
            safety: 'ok',
          }),
        );
      }

      if (!draft.core.win) {
        const guessed =
          guess(
            said,
            /\b(?:collect(?:s|ing)?|get(?:s|ting)?|eat(?:s|ing)?|find(?:s|ing)?)\s+(?:the |some |all the |lots of )?([a-z]+)/i,
            '',
          ) || guess(said, /([a-z]+)\s*[.!]?\s*$/i, 'star');
        const item = guessed === 'game' ? 'star' : guessed;
        const hazard = guess(
          said,
          /\b(?:avoid(?:s|ing)?|dodge(?:s|ing)?|watch out for|away from)\s+(?:the )?([a-z]+)/i,
          'spiky rock',
        );
        // Dangers the kid named are theirs; the spiky rock is Pixel's idea.
        const dodged = hazard === 'spiky rock' ? assumed : kid;
        const title = titleCase(`${item} quest`).slice(0, 40);
        // The kind of game, when this answer says it ("a flying game").
        const kind = MOVEMENTS.find(([re]) => re.test(said))?.[1];
        const kindPatch =
          kind && draft.core.movement?.source !== 'kid'
            ? [{ op: 'replace', path: '/core/movement', value: kid(kind) }]
            : [];
        const patch = [
          {
            op: 'replace',
            path: '/core/goal/value',
            value: `collect ${plural(item)} and dodge ${plural(hazard)}`,
          },
          {
            op: 'add',
            path: '/core/win',
            value: kid({ type: 'collect', target: item, count: 20 }),
          },
          {
            op: 'add',
            path: '/core/lose',
            value: assumed({ type: 'lives', lives: 3, loseLifeOn: [hazard] }),
          },
          { op: 'add', path: '/flavor/collectibles', value: kid([{ name: item, points: 1 }]) },
          { op: 'add', path: '/flavor/hazards', value: dodged([{ name: hazard }]) },
          { op: 'add', path: '/flavor/title', value: assumed(title) },
          { op: 'add', path: '/flavor/difficulty', value: assumed('easy') },
          ...kindPatch,
        ];
        return Promise.resolve(
          answer({
            reply: `Got it! You collect ${plural(item)} and dodge ${plural(hazard)}. ${nextQuestion(last, patch)}`,
            patch,
            safety: 'ok',
          }),
        );
      }

      // Later answers: the look or the kind of game in the kid's words.
      const patch: object[] = [];
      const look = LOOKS.find(([re]) => re.test(said))?.[1];
      if (look) patch.push({ op: 'add', path: '/flavor/artStyle', value: kid(look) });
      const kind = MOVEMENTS.find(([re]) => re.test(said))?.[1];
      if (kind) patch.push({ op: 'replace', path: '/core/movement', value: kid(kind) });
      return Promise.resolve(
        answer({
          reply: `Great idea! ${nextQuestion(last, patch)}`,
          patch,
          safety: 'ok',
        }),
      );
    },
  };
}
