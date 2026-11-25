/**
 * Picture rounds (picture-first worlds, PLANNING §10b): after the world cards, the kid sees 3 or 4
 * pictures of their world, taps the one they like or asks for a change ("make it purple", "add a
 * castle"), up to five rounds. Changing a picture takes seconds; changing a built world takes
 * minutes. The chosen picture then sets the target for the world.
 *
 * Pictures come from a `PictureProvider`: an image model (OpenAI's, being tested)
 * drawing from `picturePrompt`, or the dev provider, which pictures the world built from the
 * answers with the world player, so the whole journey works without an image key.
 */
import { WORLD_LOOKS, type World, type WorldLook } from '@sparkplay/spec';
import {
  cardFromWords,
  worldFromAnswers,
  type WorldAnswers,
  type WorldStepId,
} from './world-cards.js';

export const MAX_PICTURE_ROUNDS = 5;
export const PICTURES_PER_ROUND = 3;
/**
 * The longest a kid's own words can be, said or typed, on any "Make my own" box (Matt,
 * 2026-11-25: 120 stopped kids mid-idea; a limit stays, for the safety checks, the pictures'
 * quality and pasted text).
 */
export const KID_WORDS_MAX = 300;
/** The longest change a kid can ask for in words (they also have buttons). */
export const PICTURE_CHANGE_MAX = KID_WORDS_MAX;

export interface WorldPicture {
  id: string;
  /** Where the web app shows it from (a URL path or data URL). */
  url: string;
}

export interface PictureRound {
  pictures: WorldPicture[];
  /** What the kid asked to change to get this round (none for the first). */
  change?: string;
}

/** The picture rounds so far, and the picture the kid chose (which ends them). */
export interface PictureRounds {
  rounds: PictureRound[];
  chosen?: string;
}

export interface PictureRequest {
  /** The world as the cards (and changes so far) describe it. */
  world: World;
  look: WorldLook;
  /** The kid's latest change, if any, in their words. */
  change?: string;
  round: number;
  count: number;
}

export interface PictureProvider {
  /** "dev" or "openai". */
  name: string;
  draw(request: PictureRequest): Promise<WorldPicture[]>;
}

/** Ready-made changes kids can tap instead of typing. */
export const PICTURE_CHANGES: readonly { id: string; label: string }[] = [
  { id: 'brighter', label: 'Brighter' },
  { id: 'more-things', label: 'More things' },
  { id: 'cozier', label: 'Cozier' },
  { id: 'night', label: 'Make it night' },
  { id: 'different', label: 'Something different' },
];

export function canAskForChange(rounds: PictureRounds): boolean {
  return !rounds.chosen && rounds.rounds.length < MAX_PICTURE_ROUNDS;
}

/** The kid tapped a picture: it's chosen if it's one they were shown. */
export function choosePicture(rounds: PictureRounds, id: string): PictureRounds {
  const shown = rounds.rounds.at(-1)?.pictures.some((p) => p.id === id);
  return shown ? { ...rounds, chosen: id } : rounds;
}

export function chosenPicture(rounds: PictureRounds): WorldPicture | undefined {
  return rounds.rounds.flatMap((r) => r.pictures).find((p) => p.id === rounds.chosen);
}

const LOOK_STYLE: Record<WorldLook, string> = {
  stylized:
    'a screenshot of a cozy 3D video game for kids, smooth rounded stylized models like an animated film, soft warm light, bright clear colors',
  toy: 'a screenshot of a cute 3D video game for kids, chunky low-poly toy-like models, flat bright colors, soft light',
  realistic:
    'a screenshot of a 3D video game for kids, natural proportions and textures, soft natural light, friendly and not scary',
};

/**
 * What an image model is asked for: always a game screenshot, in a look the world player can
 * build, from behind the kid's character, showing the world's place, sky, home, pets and things.
 * No text, no real people, no famous characters.
 */
export function picturePrompt(request: PictureRequest): string {
  const { world, look, change } = request;
  const land = world.lands[0]!;
  const pet = world.pets.species.find((s) => s.id === world.pets.starters[0]);
  const home = world.homes.kinds.find((k) => k.id === world.homes.starter);
  const things = [
    ...new Set([...land.areas.flatMap((a) => a.things.slice(0, 1)), ...land.scenery.slice(0, 3)]),
  ];
  return [
    `${LOOK_STYLE[look]}.`,
    `Seen from just behind a ${world.player} walking with a ${pet?.thing ?? 'pet'}.`,
    `The place: ${land.name.toLowerCase()}, ${land.ground} ground, a ${land.sky ?? 'day'} sky.`,
    `In view: ${things.join(', ')}, ${world.coins.thing}s to collect, and a ${home?.looks[0] ?? 'little house'} as their home.`,
    change ? `Change from the last picture: ${change}.` : '',
    'Wide view, lots to explore, kid-friendly, no text, no letters, no real people, no famous characters.',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * The cards with a kid's change applied, for the dev provider (an image model reads the change
 * itself): words that name a card switch that step ("a dragon instead" makes the pet a dragon),
 * and the ready-made changes nudge the world (night makes the secret place the cave).
 */
export function applyChange(answers: WorldAnswers, change: string): WorldAnswers {
  const next = { ...answers };
  const steps: WorldStepId[] = ['world', 'you', 'pet', 'home', 'collect', 'secret', 'fun'];
  let named = false;
  for (const id of steps) {
    const card = cardFromWords(id, change);
    if (card && id !== 'fun') {
      next[id] = { pick: [card] };
      named = true;
    }
  }
  if (named) return next;
  if (/night|dark|stars/i.test(change)) next.secret = { pick: ['cave'] };
  return next;
}

export function lookOf(world: World): WorldLook {
  return world.look ?? 'stylized';
}

export const LOOKS = WORLD_LOOKS;

/** The world after the cards and every change so far (what the next pictures show). */
export function worldWithChanges(
  answers: WorldAnswers,
  changes: readonly string[],
  name?: string,
): { answers: WorldAnswers; world: World } {
  const final = changes.reduce(applyChange, answers);
  return { answers: final, world: worldFromAnswers(final, name) };
}
