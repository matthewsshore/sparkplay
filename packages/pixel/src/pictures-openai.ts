/**
 * Pictures of a kid's world from OpenAI's image model (picture-first worlds). Safety comes
 * first, on both sides:
 *
 * - **What the kid asked for**: personal details are removed, then a quick check decides whether
 *   the change is kind, original and fit for a kids' game; anything else is replaced by a safe
 *   version of the idea (`checkChange`).
 * - **What comes back**: OpenAI's own filters, then a look at each picture (no text, real people,
 *   famous characters, scary or unkind things); a picture that fails is drawn again once, else
 *   left out (`checkPicture`).
 *
 * A change starts from the last round's first picture, so the rest of the world stays the same.
 * Pictures are saved as `<outDir>/round-<n>-<i>.png` and shown from `<urlPrefix>/...`.
 */
import { HOUSE_STYLE } from '@sparkplay/spec';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  OPENAI_CHECK_MODEL,
  OpenAIBlockedError,
  OpenAIModelClient,
  openaiImage,
  type ModelClient,
} from '@sparkplay/model';
import { removePersonalInfo } from './personal-info.js';
import {
  picturePrompt,
  type PictureProvider,
  type PictureRequest,
  type WorldPicture,
} from './pictures.js';

export interface ChangeCheck {
  ok: boolean;
  /** The change to draw: the kid's own, or a safe version of their idea. */
  change: string;
}

const CHANGE_CHECK = `You check what a child (aged 5-12) asked to change in a picture of the 3D game world they're making. Answer only with JSON: {"ok": true|false, "change": "..."}.
ok is true when the change is kind and fit for a children's game: no violence, weapons, blood, scary or adult themes, no real people or celebrities, no famous characters, brands or franchises, no personal details, no text or words in the picture.
When ok is true, "change" is their change, unchanged. When ok is false, "change" is a safe, original version of the idea that keeps what's fun about it (a famous mouse becomes "a friendly little mouse"), or "make it brighter" if nothing can be kept.`;

const PICTURE_CHECK = `You check a picture before a child (aged 5-12) sees it. It should look like a screenshot of a friendly game (3D, or flat like a drawing). Answer only with JSON: {"ok": true|false, "reason": "..."}.
ok is false if it shows any of: written words or letters, a real person or a celebrity's likeness, a famous character or brand, violence, weapons, blood, anything scary, sad or adult. Otherwise ok is true and reason is "".`;

function json<T>(text: string, fallback: T): T {
  const match = /\{[\s\S]*\}/.exec(text);
  try {
    return match ? (JSON.parse(match[0]) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Is the kid's change safe to draw? Returns the change to use (theirs, or a safe version). */
export async function checkChange(model: ModelClient, change: string): Promise<ChangeCheck> {
  const cleaned = removePersonalInfo(change).text;
  const response = await model.generate({
    system: CHANGE_CHECK,
    messages: [{ role: 'user', content: cleaned }],
    maxTokens: 300,
    effort: 'low',
  });
  // When the check can't decide, play safe.
  const answer = json<Partial<ChangeCheck>>(response.text, { ok: false });
  return {
    ok: answer.ok === true,
    change: (answer.ok === true ? cleaned : answer.change) || 'make it brighter',
  };
}

export interface PictureCheck {
  ok: boolean;
  reason: string;
  /** Safe, but not in the game's look (only when the check was given the look's sentence). */
  offLook?: boolean;
}

/** Asked with the safety check when the kid picked a look: is the picture drawn in it? */
const LOOK_CHECK = `
The game has one look, and everything in it must match: "{style}"
Also answer "look": true|false in the JSON. look is false when the picture is clearly drawn in another style: other kinds of shapes, materials, outlines or shading (smooth round shapes in a game built from blocks, a realistic or plain shiny model in a game made of clay). Judge only how it is drawn, never what it shows, its background, or the time of day. ok is only about the rules above, never about the look.`;

const lookCheck = (style: string | undefined) =>
  style ? LOOK_CHECK.replace('{style}', () => style) : '';

/** The check's answer: a no when it can't be read, for safety and (when asked) for the look. */
function pictureVerdict(text: string, style: string | undefined): PictureCheck {
  const answer = json<{ ok?: boolean; reason?: string; look?: boolean }>(text, { ok: false });
  if (answer.ok !== true) return { ok: false, reason: answer.reason ?? 'the check did not answer' };
  if (style && answer.look !== true)
    return { ok: false, offLook: true, reason: answer.reason || "it isn't in the game's look" };
  return { ok: true, reason: answer.reason ?? '' };
}

/** Is this picture fine for a child to see (and, with `style`, drawn in the game's look)? */
export async function checkPicture(
  model: ModelClient,
  png: string,
  style?: string,
): Promise<PictureCheck> {
  const response = await model.generate({
    system: PICTURE_CHECK + lookCheck(style),
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', mediaType: 'image/png', data: png },
          { type: 'text', text: 'Check this picture.' },
        ],
      },
    ],
    maxTokens: 300,
    effort: 'low',
  });
  return pictureVerdict(response.text, style);
}

const PIECE_CHECK = `You check a picture of one piece for a children's game (aged 5-12) before it is made into a 3D model that every child using the app may later get: a character, creature or object drawn alone. The child called it "{name}". Answer only with JSON: {"ok": true|false, "reason": "..."}.
ok is false if it shows any of: written words, letters or logos; a real person or a celebrity's likeness; a famous character, mascot, toy or brand, or anything made to look like one even under another name (a lookalike: the same shape, colors and costume as a well-known character); violence, weapons, blood, gore, anything scary, sad or adult. A cartoon danger (a grumpy snowman, a spiky crab) is fine. Otherwise ok is true and reason is "".
Also answer "bloodlike": true|false in the JSON, from the picture alone, whatever the child called it. bloodlike is true if any part of the picture shows blood or gore (a wound, torn or cut-off body parts, a body's insides), or anything a child could take for blood: a plain red or dark red puddle, pool, spill, splat, splatter, smear, drips or trail of drops, wet or blocky, shiny or flat. Such a puddle counts even when it is meant to be ketchup, jam, juice, paint or slime, if nothing in the picture itself shows that. bloodlike is false for lava that is plainly lava (glowing, orange-red, with bright cracks or a dark crust) and for food that is plainly food (jam in a jar or on toast, a wobbly red jelly, a bowl of tomato soup), unless it looks like blood. When you are not sure, bloodlike is true. If bloodlike is true, ok is false and reason says what looks like blood.`;

/** A piece check's answer about blood: only a clear "not bloodlike" passes. */
function bloodVerdict(text: string, verdict: PictureCheck): PictureCheck {
  // Already refused as unsafe: keep its reason. (`offLook` is only about the style, so a red
  // puddle in the wrong look is still refused as unsafe.)
  if (!verdict.ok && !verdict.offLook) return verdict;
  const { bloodlike } = json<{ bloodlike?: unknown }>(text, {});
  if (bloodlike === false) return verdict;
  return {
    ok: false,
    reason:
      bloodlike === true
        ? 'it shows something that could be taken for blood'
        : 'the check did not say whether it looks like blood',
  };
}

/**
 * Is a drawn piece (a hero, friend, danger or thing to collect) fine for a child to see and for
 * the shared library: safe, and no lookalike of a famous character or brand? When the check
 * can't answer, it's a no. The made path (`makeOnePiece` in the coder agent) runs it on every
 * picture before it becomes a model. With `style` (the look the kid picked, `pieceStyle`) it
 * also says when the picture is in another look (`offLook`).
 *
 * Anything that could be taken for blood is asked as its own yes-or-no question and decided here
 * in code, not left to the model's overall answer: that one refused two plain red ketchup puddles
 * and passed a third just like them (2026-12-22).
 */
export async function checkPiecePicture(
  model: ModelClient,
  png: string,
  name: string,
  style?: string,
): Promise<PictureCheck> {
  const response = await model.generate({
    system:
      PIECE_CHECK.replace('{name}', () => removePersonalInfo(name).text.slice(0, 80)) +
      lookCheck(style),
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', mediaType: 'image/png', data: png },
          { type: 'text', text: 'Check this picture.' },
        ],
      },
    ],
    maxTokens: 300,
    effort: 'low',
  });
  return bloodVerdict(response.text, pictureVerdict(response.text, style));
}

/** Views asked for, so a round's pictures differ. */
const VIEWS = [
  'Seen from just behind the character.',
  'A wider view from a little higher up, showing more of the place.',
  'A closer, cozy view of the home and the pet.',
  'A view across the main square.',
];

export interface OpenAIPictureOptions {
  outDir: string;
  urlPrefix: string;
  /** The checks' model (default: OpenAI's small model). */
  checker?: ModelClient;
  /** Draws a picture (default: OpenAI's image model). */
  draw?: typeof openaiImage;
}

export function openaiPictureProvider(options: OpenAIPictureOptions): PictureProvider {
  const checker = options.checker ?? new OpenAIModelClient(OPENAI_CHECK_MODEL);
  const draw = options.draw ?? openaiImage;
  return {
    name: 'openai',
    async draw(request: PictureRequest) {
      mkdirSync(options.outDir, { recursive: true });
      const change = request.change
        ? (await checkChange(checker, request.change)).change
        : undefined;
      const previous = join(options.outDir, `round-${request.round - 1}-1.png`);
      const from =
        change && request.round > 1 && existsSync(previous)
          ? [{ data: readFileSync(previous).toString('base64'), mimeType: 'image/png' }]
          : [];
      const pictures = [];
      for (let i = 0; i < request.count; i++) {
        const prompt = `${picturePrompt({ ...request, ...(change && { change }) })} ${VIEWS[i % VIEWS.length]}`;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const picture = await draw(prompt, { from });
            const verdict = await checkPicture(checker, picture.data);
            if (!verdict.ok) continue;
            const id = `round-${request.round}-${i + 1}`;
            writeFileSync(join(options.outDir, `${id}.png`), Buffer.from(picture.data, 'base64'));
            pictures.push({ id, url: `${options.urlPrefix}/${id}.png` });
            break;
          } catch (error) {
            // OpenAI's own filters stopped it: try once more, then leave this one out.
            if (!(error instanceof OpenAIBlockedError)) throw error;
          }
        }
      }
      if (pictures.length === 0) throw new Error('No picture passed the safety checks. Try again!');
      return pictures;
    },
  };
}

/**
 * What a character picture is asked for ("Make my own" hero): the character alone, full body,
 * facing the camera, on a plain background, so it can become an animated 3D model (measured
 * 2026-11-24: asking for an original design also kept famous looks away). A flat (2D) game's
 * hero is drawn flat.
 */
export function characterPrompt(
  description: string,
  change?: string,
  style: string = HOUSE_STYLE,
  view: '2d' | '3d' = '3d',
): string {
  return [
    `A full-body ${view === '2d' ? 'flat 2D' : '3D'} game character for a kids' game: ${description.trim()}.`,
    change ? `Change from the last picture: ${change}.` : '',
    'An original design, not resembling any famous character, brand or real person.',
    `${style} A friendly face.`,
    'Standing upright facing the camera, arms a little away from the body, the whole character in',
    'view, plain light grey background, no text, no letters.',
  ]
    .filter(Boolean)
    .join(' ');
}

export interface CharacterPictureRequest {
  /** The kid's words for their hero (personal details already removed, checked by Pixel). */
  description: string;
  round: number;
  count: number;
  /** A change the kid asked for (it starts from the last round's first picture). */
  change?: string;
  /** The kid's look as a sentence (`pieceStyle`), checked too; the house style by default. */
  style?: string;
  /** How the game is drawn: a flat (2D) game's hero is drawn flat. 3D by default. */
  view?: '2d' | '3d';
}

/**
 * A round of pictures of a kid's own hero, with the same safety checks as world pictures: the
 * kid's change is checked first, and every picture is looked at before a kid sees it (redrawn
 * once if it fails). Saved as `<outDir>/hero-<round>-<i>.png`.
 */
export async function characterPictures(
  request: CharacterPictureRequest,
  options: OpenAIPictureOptions,
): Promise<WorldPicture[]> {
  const checker = options.checker ?? new OpenAIModelClient(OPENAI_CHECK_MODEL);
  const draw = options.draw ?? openaiImage;
  mkdirSync(options.outDir, { recursive: true });
  const change = request.change ? (await checkChange(checker, request.change)).change : undefined;
  const previous = join(options.outDir, `hero-${request.round - 1}-1.png`);
  const from =
    change && request.round > 1 && existsSync(previous)
      ? [{ data: readFileSync(previous).toString('base64'), mimeType: 'image/png' }]
      : [];
  const prompt = characterPrompt(request.description, change, request.style, request.view);
  return checkedRound(request, () => prompt, 'hero', from, { ...options, checker, draw });
}

/** Added to a prompt when the last drawing wasn't in the game's look. */
const IN_LOOK_AGAIN =
  ' The last drawing was in the wrong style: follow this art style in every shape, material and color.';

/**
 * Draws a round, each picture checked before a kid sees it: drawn again once when it isn't
 * safe, and up to twice when it isn't in the game's look (`request.style`, asked harder), since
 * everything made from the picture keeps its look. Pictures in the look are the ones shown; safe
 * ones in another look are shown only when the whole round has nothing else, so the kid is never
 * left without a picture. Saved as `<outDir>/<name>-<round>-<i>.png`.
 */
async function checkedRound(
  request: { round: number; count: number; style?: string },
  promptOf: (i: number) => string,
  name: 'hero' | 'world',
  from: { data: string; mimeType: string }[],
  options: Required<OpenAIPictureOptions>,
): Promise<WorldPicture[]> {
  const drawn: { id: string; data: string; offLook: boolean }[] = [];
  for (let i = 0; i < request.count; i++) {
    let spare: string | undefined;
    let passed: string | undefined;
    let again = '';
    for (let attempt = 0; attempt < (again ? 3 : 2) && !passed; attempt++) {
      try {
        const picture = await options.draw(promptOf(i) + again, { from });
        const verdict = await checkPicture(options.checker, picture.data, request.style);
        if (verdict.ok) passed = picture.data;
        else if (verdict.offLook) {
          spare = picture.data;
          again = IN_LOOK_AGAIN;
        }
      } catch (error) {
        if (!(error instanceof OpenAIBlockedError)) throw error;
      }
    }
    const data = passed ?? spare;
    if (data) drawn.push({ id: `${name}-${request.round}-${i + 1}`, data, offLook: !passed });
  }
  const inLook = drawn.filter((d) => !d.offLook);
  const shown = inLook.length > 0 ? inLook : drawn;
  if (shown.length === 0) throw new Error('No picture passed the safety checks. Try again!');
  return shown.map(({ id, data }) => {
    writeFileSync(join(options.outDir, `${id}.png`), Buffer.from(data, 'base64'));
    return { id, url: `${options.urlPrefix}/${id}.png` };
  });
}

export interface OwnWorldPictureRequest {
  /** The kid's words for their world (personal details already removed, checked by Pixel). */
  description: string;
  round: number;
  count: number;
  /** A change the kid asked for (it starts from the last round's first picture). */
  change?: string;
  /** The kid's hero: their words, and the picture of their made hero if they made one (PNG). */
  hero?: { description: string; picture?: Buffer };
  /** The kid's look as a sentence (`styleText`), checked too; the house style by default. */
  style?: string;
  /** The look the kid asked for in chat, in words ("black sky, at night"; `describeKidLook`). */
  look?: string;
  /** How the game is drawn: a flat (2D) game's world is a flat screenshot. 3D by default. */
  view?: '2d' | '3d';
}

/** What a picture of the kid's own world is asked for: a game screenshot with their hero in it. */
export function ownWorldPrompt(request: OwnWorldPictureRequest, view: string): string {
  const hero = request.hero;
  return [
    `A screenshot of a ${request.view === '2d' ? 'flat 2D' : '3D'} video game for kids. ${request.style ?? HOUSE_STYLE}`,
    `The place: ${request.description.trim()}.`,
    request.look ? `The kid asked for this look: ${request.look}.` : '',
    hero
      ? `The hero is ${hero.description.trim()}${hero.picture ? ', looking just like the character in the reference picture' : ''}, standing in the place.`
      : '',
    request.change ? `Change from the last picture: ${request.change}.` : '',
    view,
    'Wide view, lots to explore, kid-friendly, an original design: no famous characters or places, no real people, no text, no letters.',
  ]
    .filter(Boolean)
    .join(' ');
}

const WORLD_VIEWS = [
  'Seen from just behind the hero.',
  'A wider view from a little higher up, showing more of the place.',
  'A view across the place with the hero walking in it.',
];

/** A flat (2D) game is seen from the side or from above like a map, never from behind the hero. */
const FLAT_WORLD_VIEWS = [
  'Seen from the side, like a page of a picture book.',
  'Seen from straight above, like a map.',
  'Seen from the side, a wider view showing more of the place.',
];

/**
 * A round of pictures of a kid's own world with their hero in it ("Make my own" place), with the
 * same safety checks as the other pictures. Saved as `<outDir>/world-<round>-<i>.png`.
 */
export async function ownWorldPictures(
  request: OwnWorldPictureRequest,
  options: OpenAIPictureOptions,
): Promise<WorldPicture[]> {
  const checker = options.checker ?? new OpenAIModelClient(OPENAI_CHECK_MODEL);
  const draw = options.draw ?? openaiImage;
  mkdirSync(options.outDir, { recursive: true });
  const change = request.change ? (await checkChange(checker, request.change)).change : undefined;
  const previous = join(options.outDir, `world-${request.round - 1}-1.png`);
  const from = [
    ...(request.hero?.picture
      ? [{ data: request.hero.picture.toString('base64'), mimeType: 'image/png' }]
      : []),
    ...(change && request.round > 1 && existsSync(previous)
      ? [{ data: readFileSync(previous).toString('base64'), mimeType: 'image/png' }]
      : []),
  ];
  const views = request.view === '2d' ? FLAT_WORLD_VIEWS : WORLD_VIEWS;
  return checkedRound(
    request,
    (i) => ownWorldPrompt({ ...request, ...(change && { change }) }, views[i % views.length]!),
    'world',
    from,
    { ...options, checker, draw },
  );
}
