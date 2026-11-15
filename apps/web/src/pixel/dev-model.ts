/**
 * A scripted stand-in for Pixel's model, so the app works end to end with no key and no cost.
 * It answers in Pixel's real format (reply + spec patch), guessing from simple keywords:
 *
 * 1. The first message becomes the hero; movement and controls are guessed. Pixel asks what to
 *    collect.
 * 2. The next message fills the rest (what to collect, what to avoid, win and lose, a title).
 * 3. After that the plan is ready, and further messages are acknowledged.
 *
 * It also redirects a few obviously violent words, to show the safety path.
 */
import type { TextModel } from '@sparkplay/pixel';
import { cameraFor } from '@sparkplay/spec';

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
        core?: { hero?: unknown; win?: unknown; movement?: { value?: string }; goal?: unknown };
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
        const movement =
          draft.core?.movement?.value ?? MOVEMENTS.find(([re]) => re.test(said))?.[1] ?? 'top-down';
        const role = said.slice(0, 190) || 'a brave little hero';
        return Promise.resolve(
          answer({
            reply: `Ooh, I love it! What should your hero collect?`,
            choices: ['Stars', 'Coins', 'Gems'],
            patch: [
              { op: 'add', path: '/core/hero', value: { role: kid(role) } },
              { op: 'add', path: '/core/goal', value: assumed(`explore and collect things`) },
              { op: 'add', path: '/flavor/setting', value: kid(placeFor(said)) },
              { op: 'add', path: '/core/movement', value: assumed(movement) },
              { op: 'add', path: '/flavor/camera', value: assumed(cameraFor(movement)) },
              { op: 'add', path: '/core/controls', value: assumed(CONTROLS[movement]) },
            ],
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
        const item =
          guess(
            said,
            /\b(?:collect(?:s|ing)?|get(?:s|ting)?|eat(?:s|ing)?|find(?:s|ing)?)\s+(?:the |some |all the |lots of )?([a-z]+)/i,
            '',
          ) || guess(said, /([a-z]+)\s*[.!]?\s*$/i, 'star');
        const hazard = guess(
          said,
          /\b(?:avoid(?:s|ing)?|dodge(?:s|ing)?|watch out for|away from)\s+(?:the )?([a-z]+)/i,
          'spiky rock',
        );
        const title = titleCase(`${item} quest`).slice(0, 40);
        return Promise.resolve(
          answer({
            reply: `Got it! You collect ${plural(item)} and dodge ${plural(hazard)}. I think I have what I need!`,
            patch: [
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
              { op: 'add', path: '/flavor/hazards', value: assumed([{ name: hazard }]) },
              { op: 'add', path: '/flavor/title', value: assumed(title) },
              { op: 'add', path: '/flavor/difficulty', value: assumed('easy') },
            ],
            safety: 'ok',
          }),
        );
      }

      return Promise.resolve(
        answer({
          reply: "Great idea! I'll remember that. Ready when you are!",
          patch: [],
          safety: 'ok',
        }),
      );
    },
  };
}
