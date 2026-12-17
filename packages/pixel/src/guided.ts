/**
 * Guided Pixel: picture-card steps that make a game plan without a model. The kid taps a card on
 * each step (kind of game, hero, place, goal, friends and dangers, how it's seen), or says
 * "something else", or asks for a surprise. Taps fill the plan in plain code, so a kid who only
 * taps costs nothing in model calls; words go to Pixel (its model and safety checks) for the
 * fields that need understanding.
 *
 * The cards are picked from what the platform does well today: heroes with cute 3D models in the
 * library (`assets/packs`), places with a backdrop or theme, things with models. Change them here.
 * Kids aged 5-7 get the first four steps; the rest are picked for them.
 */
import type {
  ControlScheme,
  Field,
  GameCamera,
  GameSpecDraft,
  LoseCondition,
  MovementStyle,
  WinCondition,
} from '@sparkplay/spec';
import { ART_STYLES, PET_NOTE, petOf } from '@sparkplay/spec';
import { ageBand } from './prompt.js';
import { MAX_FUN, WORLD_FUN, WORLD_PETS } from './world-cards.js';
import { withJourneyDefaults } from './journey.js';

export type GuidedStepId =
  | 'kind'
  | 'hero'
  | 'place'
  | 'goal'
  | 'extras'
  | 'view'
  // What it looks like: Cartoon, Toys and clay, Blocks (Matt, 2026-11-25) or Flat, like a drawing
  // (a flat 2D game, roadmap E4).
  | 'style'
  // The world's questions kids actually ask for, after the place: a pet that follows you and
  // fun things (2026-11-24: home and magic door dropped, no kid asked for them).
  | 'pet'
  | 'fun';

/** One card a kid can tap. `picture` names what to show: `model:<pack>/<id>`, `place:<id>`, `icon:<id>`. */
export interface GuidedCard {
  id: string;
  label: string;
  picture: string;
}

interface KindCard extends GuidedCard {
  movement: MovementStyle;
  controls: ControlScheme;
  /** Cameras that fit this movement; the first is the usual one. */
  cameras: readonly GameCamera[];
  /** "jump on platforms" (for the plan's goal sentence). */
  doing: string;
}

interface HeroCard extends GuidedCard {
  /** The hero in plain words, matching the model library ("a little fox"). */
  role: string;
  /** Only for these kinds of game (a spaceship flies). */
  kinds?: readonly string[];
}

interface PlaceCard extends GuidedCard {
  /**
   * The ready world this place is (`WORLD_PLACES` in `world-cards.ts`): its picture is that world's
   * screenshot (`world:<id>`, rendered by `pnpm cards`), and explore games will be built in it.
   */
  world: string;
  /** "a sunny forest" (the plan's setting). */
  setting: string;
  /** "in the forest" (for the goal sentence). */
  in: string;
  /**
   * Words and phrases that name this place in a kid's setting ("under the sea", "underwater"):
   * only words that mean this place, never ones any setting can have ("under", "land", "high"),
   * so "a forest under the moon" isn't the reef. The builder picks the place's ready look with
   * them (`readyWorldLook`; `pnpm world-looks` writes them to `assets/looks/index.json`).
   */
  names: readonly string[];
  /** Something to collect that fits the place, beside stars, coins and gems. */
  collect?: string;
  /** Only for these kinds of game (a space station is walked around). */
  kinds?: readonly string[];
}

interface GoalCard extends GuidedCard {
  win: 'collect' | 'reach-goal' | 'survive' | 'just-play';
  /** What to collect or reach. */
  target?: string;
}

interface ExtraCard extends GuidedCard {
  type: 'hazard' | 'enemy' | 'helper' | 'none';
  /** How an enemy moves. */
  behavior?: 'patrol' | 'chase';
  /** What a helper does. */
  effect?: 'extra-life' | 'speed' | 'big-jump';
  /** Only in these places, or for these kinds of game. */
  places?: readonly string[];
  kinds?: readonly string[];
  /** Too scary for the youngest. */
  olderOnly?: boolean;
}

const SIDE = ['side'] as const;
const WALK = ['behind', 'above'] as const;

export const KINDS: readonly KindCard[] = [
  {
    id: 'jump',
    label: 'Jump on platforms',
    picture: 'icon:jump',
    movement: 'platformer',
    controls: 'buttons',
    cameras: SIDE,
    doing: 'jump on platforms',
  },
  {
    id: 'run',
    label: 'Run and dodge',
    picture: 'icon:run',
    movement: 'auto-runner',
    controls: 'tap',
    cameras: SIDE,
    doing: 'run and dodge',
  },
  {
    id: 'fly',
    label: 'Fly through the sky',
    picture: 'icon:fly',
    movement: 'flying',
    controls: 'tap',
    cameras: SIDE,
    doing: 'fly around',
  },
  {
    id: 'explore',
    label: 'Walk around and explore',
    picture: 'icon:explore',
    movement: 'top-down',
    controls: 'drag',
    // Seen from behind the hero (the talk-first journey doesn't ask); a kid can still walk by
    // tapping where to go, so "Tap where to go" is part of exploring now.
    cameras: ['behind'],
    doing: 'explore',
  },
];

export const HEROES: readonly HeroCard[] = [
  { id: 'fox', label: 'Fox', picture: 'model:kenney-cube-pets/animal-fox', role: 'a little fox' },
  { id: 'bunny', label: 'Bunny', picture: 'model:kenney-cube-pets/animal-bunny', role: 'a bunny' },
  { id: 'cat', label: 'Cat', picture: 'model:kenney-cube-pets/animal-cat', role: 'a cat' },
  { id: 'puppy', label: 'Puppy', picture: 'model:kenney-cube-pets/animal-dog', role: 'a puppy' },
  {
    id: 'penguin',
    label: 'Penguin',
    picture: 'model:kenney-cube-pets/animal-penguin',
    role: 'a penguin',
  },
  { id: 'panda', label: 'Panda', picture: 'model:kenney-cube-pets/animal-panda', role: 'a panda' },
  {
    id: 'monkey',
    label: 'Monkey',
    picture: 'model:kenney-cube-pets/animal-monkey',
    role: 'a monkey',
  },
  {
    id: 'chick',
    label: 'Chick',
    picture: 'model:kenney-cube-pets/animal-chick',
    role: 'a little chick',
  },
  {
    id: 'astronaut',
    label: 'Astronaut',
    picture: 'model:kenney-space/astronaut-a',
    role: 'an astronaut',
  },
  { id: 'lion', label: 'Lion', picture: 'model:kenney-cube-pets/animal-lion', role: 'a lion' },
  { id: 'pig', label: 'Pig', picture: 'model:kenney-cube-pets/animal-pig', role: 'a little pig' },
  { id: 'koala', label: 'Koala', picture: 'model:kenney-cube-pets/animal-koala', role: 'a koala' },
  {
    id: 'alien',
    label: 'Alien blob',
    picture: 'model:kenney-platformer-3d/character-oobi',
    role: 'a purple alien blob',
  },
  {
    id: 'spaceship',
    label: 'Spaceship',
    picture: 'model:kenney-space/craft-speeder-a',
    role: 'a spaceship',
    kinds: ['fly'],
  },
];

const SIDE_KINDS = ['jump', 'run', 'fly'];
const WALK_KINDS = ['explore', 'tap'];

export const PLACES: readonly PlaceCard[] = [
  {
    id: 'reef',
    label: 'Under the sea',
    picture: 'world:reef',
    world: 'reef',
    setting: 'a coral reef under the sea',
    in: 'under the sea',
    names: [
      'reef',
      'coral',
      'under the sea',
      'under the ocean',
      'under water',
      'underwater',
      'undersea',
      'sea floor',
      'ocean floor',
      'bottom of the sea',
    ],
    collect: 'shell',
  },
  {
    id: 'town',
    label: 'Sunny town',
    picture: 'world:town',
    world: 'town',
    setting: 'a sunny little town',
    in: 'in town',
    names: ['town', 'city', 'village'],
    collect: 'coin',
  },
  {
    id: 'forest',
    label: 'Forest',
    picture: 'world:forest',
    world: 'forest',
    setting: 'a sunny forest',
    in: 'in the forest',
    names: ['forest', 'woods'],
    collect: 'mushroom',
  },
  {
    id: 'jungle',
    label: 'Jungle',
    picture: 'world:jungle',
    world: 'jungle',
    setting: 'a green jungle',
    in: 'in the jungle',
    names: ['jungle', 'rainforest'],
    collect: 'melon',
  },
  {
    id: 'castle',
    label: 'Castle',
    picture: 'world:castle',
    world: 'castle',
    setting: 'a big castle',
    in: 'in the castle',
    names: ['castle', 'palace'],
    collect: 'key',
  },
  {
    id: 'snow',
    label: 'Snowy land',
    picture: 'world:snow',
    world: 'snow',
    setting: 'a snowy land',
    in: 'in the snow',
    names: ['snow', 'snowy', 'ice land', 'icy', 'frozen', 'winter', 'arctic', 'north pole'],
  },
  {
    id: 'beach',
    label: 'Beach',
    picture: 'world:beach',
    world: 'beach',
    setting: 'a sunny beach',
    in: 'on the beach',
    names: ['beach', 'seaside', 'sandy shore'],
    collect: 'treasure chest',
  },
  {
    id: 'meadow',
    label: 'Meadow',
    picture: 'world:meadow',
    world: 'meadow',
    setting: 'a flower meadow',
    in: 'in the meadow',
    names: ['meadow', 'flower field', 'field of flowers'],
    collect: 'carrot',
  },
  {
    id: 'space',
    label: 'Outer space',
    picture: 'world:space',
    world: 'space',
    setting: 'outer space with planets',
    in: 'in space',
    names: ['space', 'outer space', 'planets', 'galaxy'],
    collect: 'crystal',
    // Walk-around games get the space station (the same world), so each kind sees one space card.
    kinds: SIDE_KINDS,
  },
  {
    id: 'sky',
    label: 'Up in the clouds',
    picture: 'world:sky',
    world: 'sky',
    setting: 'high up in the clouds',
    in: 'in the clouds',
    names: ['sky', 'clouds', 'cloud land'],
    kinds: SIDE_KINDS,
  },
  {
    id: 'space-station',
    label: 'Space station',
    picture: 'world:space',
    world: 'space',
    setting: 'a big space station',
    in: 'on the space station',
    names: ['space station', 'space base'],
    collect: 'supply pod',
    kinds: WALK_KINDS,
  },
];

export const EXTRAS: readonly ExtraCard[] = [
  { id: 'none', label: 'No dangers, just fun', picture: 'icon:none', type: 'none' },
  {
    id: 'spikes',
    label: 'Spikes',
    picture: 'model:kenney-platformer-3d/trap-spikes',
    type: 'hazard',
  },
  { id: 'saws', label: 'Spinning saws', picture: 'model:kenney-platformer-3d/saw', type: 'hazard' },
  { id: 'bombs', label: 'Bombs', picture: 'model:kenney-platformer-3d/bomb', type: 'hazard' },
  {
    id: 'fire',
    label: 'Campfires',
    picture: 'model:kenney-nature/campfire-logs',
    type: 'hazard',
    places: ['forest', 'castle', 'jungle', 'snow'],
  },
  {
    id: 'bees',
    label: 'Buzzy bees',
    picture: 'model:kenney-cube-pets/animal-bee',
    type: 'enemy',
    behavior: 'patrol',
    places: ['forest', 'jungle', 'meadow'],
  },
  {
    id: 'crabs',
    label: 'Crabs',
    picture: 'model:kenney-cube-pets/animal-crab',
    type: 'enemy',
    behavior: 'patrol',
    places: ['beach'],
  },
  {
    id: 'meteors',
    label: 'Meteors',
    picture: 'model:kenney-space/meteor',
    type: 'hazard',
    places: ['space', 'space-station', 'sky'],
  },
  {
    id: 'aliens',
    label: 'Aliens',
    picture: 'model:kenney-space/alien',
    type: 'enemy',
    behavior: 'patrol',
    places: ['space', 'space-station'],
  },
  {
    id: 'zombies',
    label: 'Zombies',
    picture: 'model:kenney-characters/character-zombie-boy',
    type: 'enemy',
    behavior: 'chase',
    places: ['castle', 'forest'],
    olderOnly: true,
  },
  {
    id: 'hearts',
    label: 'Hearts for extra lives',
    picture: 'model:kenney-platformer-3d/heart',
    type: 'helper',
    effect: 'extra-life',
  },
  { id: 'speed', label: 'Speed boost', picture: 'icon:speed', type: 'helper', effect: 'speed' },
  {
    id: 'spring',
    label: 'Super jump',
    picture: 'icon:spring',
    type: 'helper',
    effect: 'big-jump',
    kinds: ['jump'],
  },
];

/** What a dangerous card is called in the plan (its name in the game). */
const DANGER_NAME: Record<string, string> = {
  spikes: 'spikes',
  saws: 'saw',
  bombs: 'bomb',
  fire: 'fire',
  bees: 'bee',
  crabs: 'crab',
  meteors: 'meteor',
  aliens: 'alien',
  zombies: 'zombie',
};
const HELPER_NAME: Record<string, string> = {
  hearts: 'heart',
  speed: 'speed star',
  spring: 'spring',
};

/** How many of a thing a kid can choose to collect. */
export const COUNTS = { little: [5, 10], other: [5, 10, 20] } as const;
const SURVIVE_SECONDS = 60;
/** At most this many friends and dangers. */
export const MAX_EXTRAS = 3;

/** A kid's answer to a step: cards they tapped (a surprise is a tap too), or their own words. */
export type GuidedAnswer =
  | {
      pick: string[];
      count?: number;
      surprise?: boolean;
      /** Still picking (friends and dangers take several taps, then "That's it"). */
      open?: boolean;
    }
  | {
      text: string;
      /** The picture the kid picked for a "Make my own" hero or world (its id). */
      picture?: string;
      /**
       * A world the kid made ("Make my own" place), as read from the picture they picked: what
       * to collect there and its key things (2026-11-24, the world's look).
       */
      look?: { collect: string; things: string[] };
    };
export type GuidedAnswers = Partial<Record<GuidedStepId, GuidedAnswer>>;

/** A step as the kid sees it now: the question and the cards that fit the answers so far. */
export interface GuidedStepView {
  id: GuidedStepId;
  question: string;
  cards: GuidedCard[];
  /** Up to this many cards may be picked (1 = pick one). */
  pickUpTo: number;
  /** For a collect goal: how many to choose from. */
  counts?: readonly number[];
}

const QUESTION: Record<GuidedStepId, string> = {
  kind: 'What kind of game do you want to make?',
  hero: 'Who are you?',
  place: 'What world are you in?',
  goal: 'How do you win?',
  extras: 'Anything to watch out for? Pick up to three!',
  view: 'How do you want to see your game?',
  style: 'What should it look like?',
  pet: 'Who follows you around?',
  fun: 'What fun things can you do? Pick up to two!',
};

const picked = (a: GuidedAnswer | undefined) => (a && 'pick' in a ? a.pick : []);
const first = (a: GuidedAnswer | undefined) => picked(a)[0];
const fits = (kinds: readonly string[] | undefined, kind: string | undefined) =>
  !kinds || !kind || kinds.includes(kind);
const card = <T extends GuidedCard>(list: readonly T[], id: string | undefined) =>
  list.find((c) => c.id === id);
const strip = ({ id, label, picture }: GuidedCard): GuidedCard => ({ id, label, picture });

/**
 * How you win, asked before the place (2026-11-23 journey): "Collect stars" stands for collecting,
 * and the place picked later swaps in its own thing (mushrooms in the forest, keys in the castle).
 */
const GOALS: readonly GoalCard[] = [
  {
    id: 'collect-star',
    label: 'Collect stars',
    picture: 'icon:collect-star',
    win: 'collect',
    target: 'star',
  },
  {
    id: 'reach-flag',
    label: 'Get to the flag',
    picture: 'model:kenney-platformer-3d/flag',
    win: 'reach-goal',
    target: 'flag',
  },
  {
    id: 'survive',
    label: `Stay safe for ${SURVIVE_SECONDS} seconds`,
    picture: 'icon:survive',
    win: 'survive',
  },
  {
    // No winning (roadmap E2): the game goes on, with the place's things to pick up for points.
    id: 'just-play',
    label: 'Just play',
    picture: 'icon:just-play',
    win: 'just-play',
  },
];

/** What a collect goal picks up: the place's own thing (a made world's, as read), else stars. */
function collectTarget(place: PlaceCard | undefined, answer: GuidedAnswer | undefined): string {
  const made = answer && 'text' in answer ? answer.look?.collect : undefined;
  return place?.collect ?? (made || 'star');
}

function plural(name: string): string {
  if (/s$/.test(name)) return name;
  if (/[^aeiou]y$/.test(name)) return `${name.slice(0, -1)}ies`;
  if (/(x|ch|sh)$/.test(name)) return `${name}es`;
  return `${name}s`;
}

/**
 * Friends and dangers that fit. The kid picks them before the place, so the cards they see aren't
 * limited by it (`byPlace` false); the defaults for kids who aren't asked do follow the place.
 */
function extraCards(answers: GuidedAnswers, age: number, byPlace = true): ExtraCard[] {
  const kind = first(answers.kind);
  const place = byPlace ? first(answers.place) : undefined;
  const little = ageBand(age) === 'little';
  return EXTRAS.filter(
    (e) =>
      fits(e.kinds, kind) &&
      (!e.places || !place || e.places.includes(place)) &&
      !(little && e.olderOnly),
  );
}

/**
 * The steps a kid answers, in order: the talk-first journey's (`journey.ts`), the same at every
 * age (Matt, 2026-11-25): kind of game, the look (before the hero, so the hero's pictures are
 * drawn in it), how you win, who you are, the world, then friends and dangers. Where it's seen
 * from, the pet and the fun things aren't asked any more.
 */
export function stepsFor(): GuidedStepId[] {
  return ['kind', 'style', 'goal', 'hero', 'place', 'extras'];
}

/** One step as the kid sees it, with the cards that fit the answers so far. */
export function guidedStep(id: GuidedStepId, age: number, answers: GuidedAnswers): GuidedStepView {
  const kind = first(answers.kind);
  switch (id) {
    case 'kind':
      return { id, question: QUESTION.kind, cards: KINDS.map(strip), pickUpTo: 1 };
    case 'hero':
      return {
        id,
        question: QUESTION.hero,
        // "Make my own" last: the kid says or types their hero and picks a picture of it.
        cards: [...HEROES.filter((h) => fits(h.kinds, kind)).map(strip), MAKE_OWN],
        pickUpTo: 1,
      };
    case 'place':
      return {
        id,
        question: QUESTION.place,
        // "Make my own" last: the kid says or types their world and picks a picture of it.
        cards: [...PLACES.filter((p) => fits(p.kinds, kind)).map(strip), MAKE_OWN],
        pickUpTo: 1,
      };
    case 'goal':
      return {
        id,
        question: QUESTION.goal,
        cards: GOALS.map(strip),
        pickUpTo: 1,
        counts: COUNTS.other,
      };
    case 'extras':
      return {
        id,
        question: QUESTION.extras,
        cards: extraCards(answers, age, false).map(strip),
        pickUpTo: MAX_EXTRAS,
      };
    case 'pet':
      return { id, question: QUESTION.pet, cards: WORLD_PETS.map(strip), pickUpTo: 1 };
    case 'style':
      return {
        id,
        question: QUESTION.style,
        cards: ART_STYLES.map((s) => ({ id: s.id, label: s.label, picture: `style:${s.id}` })),
        pickUpTo: 1,
      };
    case 'fun':
      return { id, question: QUESTION.fun, cards: WORLD_FUN.map(strip), pickUpTo: MAX_FUN };
    case 'view': {
      const cameras = card(KINDS, kind)?.cameras ?? WALK;
      return {
        id,
        question: QUESTION.view,
        cards: cameras.map((c) => ({ id: c, label: CAMERA_LABEL[c], picture: `icon:camera-${c}` })),
        pickUpTo: 1,
      };
    }
  }
}

/**
 * The "Make my own" card on the hero and place steps: the app asks the kid about their idea and
 * draws pictures of it instead of taking it as an answer (kid-test critical path, steps 3-4).
 */
export const MAKE_OWN: GuidedCard = { id: 'own', label: 'Make my own', picture: 'icon:make-own' };

const CAMERA_LABEL: Record<GameCamera, string> = {
  behind: 'Behind the hero',
  side: 'From the side',
  above: 'From above, like a map',
};

/**
 * "Surprise me": a card for the step, picked with `random` (0 to 1). For friends and dangers,
 * one danger and one helper.
 */
export function surprise(
  id: GuidedStepId,
  age: number,
  answers: GuidedAnswers,
  random: () => number,
): GuidedAnswer {
  const view = guidedStep(id, age, answers);
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length) % list.length]!;
  if (id === 'extras') {
    const cards = extraCards(answers, age, false);
    const danger = pick(cards.filter((c) => c.type === 'hazard' || c.type === 'enemy'));
    const helper = pick(cards.filter((c) => c.type === 'helper'));
    return { pick: [danger.id, helper.id], surprise: true };
  }
  if (id === 'fun') {
    const a = pick(view.cards).id;
    const b = pick(view.cards).id;
    return { pick: a === b ? [a] : [a, b], surprise: true };
  }
  // A surprise is always a ready card, never "Make my own".
  const chosen = pick(view.cards.filter((c) => c.id !== MAKE_OWN.id));
  return {
    pick: [chosen.id],
    surprise: true,
    ...(id === 'goal' && view.counts && { count: pick(view.counts) }),
  };
}

/** The answers with a card tapped, or untapped (friends and dangers allow several). */
export function toggle(answers: GuidedAnswers, id: GuidedStepId, cardId: string): GuidedAnswers {
  const now = picked(answers[id]);
  if (id === 'fun') {
    if (now.includes(cardId))
      return { ...answers, fun: { pick: now.filter((c) => c !== cardId), open: true } };
    return now.length >= MAX_FUN
      ? answers
      : { ...answers, fun: { pick: [...now, cardId], open: true } };
  }
  if (id !== 'extras') return { ...answers, [id]: { pick: [cardId] } };
  if (now.includes(cardId))
    return { ...answers, extras: { pick: now.filter((c) => c !== cardId), open: true } };
  // "No dangers" stands alone.
  if (cardId === 'none') return { ...answers, extras: { pick: ['none'], open: true } };
  const rest = now.filter((c) => c !== 'none');
  return rest.length >= MAX_EXTRAS
    ? answers
    : { ...answers, extras: { pick: [...rest, cardId], open: true } };
}

/**
 * The answers with a card picked (`on`) or unpicked, whatever it was before: a tap says which it
 * wants, so the same tap sent twice (a double tap, a form sent again) can't undo itself the way
 * {@link toggle} would. Picking a card on a pick-one step replaces the pick; unpicking it there
 * changes nothing.
 */
export function setPick(
  answers: GuidedAnswers,
  id: GuidedStepId,
  cardId: string,
  on: boolean,
): GuidedAnswers {
  const now = picked(answers[id]);
  const several = id === 'extras' || id === 'fun';
  if (!several) return on ? toggle(answers, id, cardId) : answers;
  // Already as asked: nothing changes (an unpicked card on an untouched step stays untouched).
  if (now.includes(cardId) === on) return answers;
  return toggle(answers, id, cardId);
}

/**
 * The step the kid answers next, or null when every step is answered. A step counts as answered
 * with words, or with cards that still fit the answers before it (a changed kind of game can
 * rule out a picked place) and are finished: friends and dangers closed with "That's it", and a
 * collect goal with how many.
 */
export function nextStep(age: number, answers: GuidedAnswers): GuidedStepId | null {
  for (const id of stepsFor()) {
    const answer = answers[id];
    if (!answer) return id;
    if ('text' in answer) continue;
    if (answer.open || answer.pick.length === 0) return id;
    const fitting = new Set(guidedStep(id, age, answers).cards.map((c) => c.id));
    if (!answer.pick.every((c) => fitting.has(c))) return id;
    if (id === 'goal' && answer.pick[0]!.startsWith('collect-') && !answer.count) return id;
  }
  return null;
}

/** Which plan fields each step decides. */
const STEP_FIELDS: Record<GuidedStepId, { core: string[]; flavor: string[] }> = {
  kind: { core: ['movement', 'controls'], flavor: ['camera'] },
  hero: { core: ['hero'], flavor: [] },
  place: { core: [], flavor: ['setting'] },
  goal: { core: ['win', 'goal'], flavor: ['collectibles'] },
  extras: { core: ['lose'], flavor: ['hazards', 'enemies', 'powerUps'] },
  view: { core: [], flavor: ['camera'] },
  style: { core: [], flavor: ['artStyle', 'view'] },
  // The world's own answers go to the builder as notes for now (see WORLD_NOTES).
  pet: { core: [], flavor: [] },
  fun: { core: [], flavor: [] },
};

/**
 * How the pet and fun things reach the builder: one note each, replaced when the kid changes the
 * answer. The pet follows the hero; fun things become the game's helpers.
 */
const WORLD_NOTES: Record<'pet' | 'fun' | 'things', string> = {
  pet: PET_NOTE,
  fun: 'Fun things:',
  // A made world's key things (made as models for it): the level should have them.
  things: 'Things in this world (put them in the level as scenery):',
};
const isWorldNote = (text: string) => Object.values(WORLD_NOTES).some((p) => text.startsWith(p));

/** The pet the plan's notes name ("a little fox"), if the kid picked one (`@sparkplay/spec`). */
export { petOf };

/**
 * The plan with the cards' answers in it. Fields of steps answered with cards (or picked for a
 * young kid) come from the cards, replacing what was there; fields of steps answered in words,
 * or not answered yet, stay as they are, so what Pixel made of the kid's words is kept.
 */
export function withGuided(
  draft: GameSpecDraft,
  answers: GuidedAnswers,
  age: number,
): GameSpecDraft {
  const guided = guidedDraft(answers, age).draft;
  const core: Record<string, unknown> = { ...draft.core };
  const flavor: Record<string, unknown> = { ...draft.flavor };
  const fromCore = guided.core as Record<string, unknown>;
  const fromFlavor = guided.flavor as Record<string, unknown>;
  const asked = stepsFor();
  // Dangers the kid named in their own words ("grumpy clouds") are theirs: the cards' defaults
  // never replace them.
  const kidDangers =
    draft.flavor.hazards?.source === 'kid' ||
    draft.flavor.enemies?.source === 'kid' ||
    draft.core.lose?.source === 'kid';
  const byCards = (id: GuidedStepId) => {
    const a = answers[id];
    if (a) return 'pick' in a && a.pick.length > 0;
    // Friends and dangers a young kid isn't asked about come from the cards' defaults.
    return id === 'extras' && !asked.includes(id) && !kidDangers;
  };
  const steps = (Object.keys(STEP_FIELDS) as GuidedStepId[]).filter(byCards);
  // How you lose follows the goal too (surviving needs a danger), unless the kid named theirs.
  if (byCards('goal') && !steps.includes('extras') && !kidDangers) steps.push('extras');
  for (const id of steps) {
    for (const key of STEP_FIELDS[id].core) {
      if (fromCore[key] === undefined) delete core[key];
      else core[key] = fromCore[key];
    }
    for (const key of STEP_FIELDS[id].flavor) {
      if (fromFlavor[key] === undefined) delete flavor[key];
      else flavor[key] = fromFlavor[key];
    }
  }
  flavor.view ??= guided.flavor.view;
  flavor.difficulty ??= guided.flavor.difficulty;
  const title = draft.flavor.title;
  if (
    guided.flavor.title &&
    (!title || (title.source === 'assumed' && MADE_UP_TITLE.test(title.value)))
  )
    flavor.title = guided.flavor.title;
  // The world's notes always come from the latest answers.
  const kept = draft.notes.filter((n) => !isWorldNote(n.value));
  const notes = [...kept, ...guided.notes.filter((n) => !kept.some((d) => d.value === n.value))];
  return withJourneyDefaults({
    ...draft,
    core,
    flavor,
    notes,
  });
}

/** The picture the kid picked for their own hero or world: that step is now answered. */
export function withPicture(
  answers: GuidedAnswers,
  step: 'hero' | 'place',
  picture: string,
): GuidedAnswers {
  const answer = answers[step];
  const text = answer && 'text' in answer ? answer : { text: '' };
  return { ...answers, [step]: { ...text, picture } };
}

const TITLE_PLACE: Record<string, string> = {
  reef: 'Reef',
  town: 'Town',
  forest: 'Forest',
  jungle: 'Jungle',
  castle: 'Castle',
  snow: 'Snow',
  beach: 'Beach',
  meadow: 'Meadow',
  space: 'Space',
  sky: 'Sky',
  'space-station': 'Space Station',
};

function guidedTitle(hero: string, place: string): string {
  return `${hero}'s ${TITLE_PLACE[place] ?? 'Big'} Adventure`;
}

/** A title the cards made up (replaced when the hero or place changes). */
const MADE_UP_TITLE = /^[A-Za-z ]+'s [A-Za-z ]+ Adventure$/;

export interface GuidedResult {
  draft: GameSpecDraft;
  /** Steps answered in the kid's own words that Pixel's model must turn into plan fields. */
  needsPixel: GuidedStepId[];
}

/**
 * The game plan from the answers, in plain code. Taps (and surprises the kid asked for) count as
 * the kid's choices; steps the kid wasn't asked (by age) are filled in as Pixel's assumptions.
 * Words go where the plan takes plain words (the hero, the place); where it needs a structured
 * value (how the hero moves, how you win), the step is listed in `needsPixel`.
 */
export function guidedDraft(answers: GuidedAnswers, age: number): GuidedResult {
  const little = ageBand(age) === 'little';
  const asked = new Set(stepsFor());
  const needsPixel: GuidedStepId[] = [];
  const kid = <T>(value: T): Field<T> => ({ value, source: 'kid', locked: false });
  const assumed = <T>(value: T): Field<T> => ({ value, source: 'assumed', locked: false });
  const text = (a: GuidedAnswer | undefined) =>
    a && 'text' in a ? a.text.trim().slice(0, 200) : undefined;

  const draft: GameSpecDraft = {
    specVersion: 1,
    core: {},
    flavor: { view: assumed('3d') },
    notes: [],
  };

  // Kind of game: movement, controls and the usual camera.
  const kind = card(KINDS, first(answers.kind));
  if (kind) {
    draft.core.movement = kid(kind.movement);
    draft.core.controls = kid(kind.controls);
  } else if (text(answers.kind)) needsPixel.push('kind');

  // Hero.
  const hero = card(HEROES, first(answers.hero));
  const heroWords = hero?.role ?? text(answers.hero);
  if (heroWords) draft.core.hero = { role: kid(heroWords) };

  // Place.
  const place = card(PLACES, first(answers.place));
  const placeWords = place?.setting ?? text(answers.place);
  if (placeWords) draft.flavor.setting = kid(placeWords);

  // How it's seen: the kid's pick, or the kind's usual camera.
  const camera = first(answers.view) as GameCamera | undefined;
  if (camera && kind?.cameras.includes(camera)) draft.flavor.camera = kid(camera);
  else if (kind) {
    // Side-on follows from the kind the kid picked (jumping games are seen side-on); otherwise
    // the usual camera is Pixel's default.
    const usual = kind.cameras[0]!;
    draft.flavor.camera = kind.cameras.length === 1 ? kid(usual) : assumed(usual);
  }

  // What it looks like: the picked style (every picture and model asks for it), or the kid's
  // own words for one. "Flat, like a drawing" makes a flat (2D) game, seen from above like a map
  // when it walks around (behind the hero needs 3D).
  const style = ART_STYLES.find((s) => s.id === first(answers.style));
  const styleWords = style?.id ?? text(answers.style);
  if (styleWords) draft.flavor.artStyle = kid(styleWords);
  if (style?.view === '2d') {
    draft.flavor.view = kid('2d');
    const seen = draft.flavor.camera;
    if (seen?.value === 'behind') draft.flavor.camera = { ...seen, value: 'above' };
  }

  // Friends and dangers (assumed for the youngest: one gentle danger and hearts).
  let extras = picked(answers.extras)
    .map((id) => card(EXTRAS, id))
    .filter((e): e is ExtraCard => e !== undefined);
  const extrasSource = asked.has('extras') && answers.extras ? kid : assumed;
  if (!asked.has('extras')) {
    const fitting = extraCards(answers, age);
    // A danger that belongs to the place (an animal, else a thing), else spikes.
    const gentle =
      fitting.find((e) => e.type === 'enemy') ??
      fitting.find((e) => e.type === 'hazard' && e.places) ??
      fitting.find((e) => e.id === 'spikes')!;
    extras = [gentle, ...fitting.filter((e) => e.id === 'hearts')];
  }
  if (text(answers.extras)) {
    draft.notes.push(kid(`Friends and dangers: ${text(answers.extras)!}`));
    needsPixel.push('extras');
  }

  // Goal: how you win.
  const goal = GOALS.find((g) => g.id === first(answers.goal));
  const goalAnswer = answers.goal && 'pick' in answers.goal ? answers.goal : undefined;
  let win: WinCondition | undefined;
  if (goal?.win === 'collect') {
    const counts = little ? COUNTS.little : COUNTS.other;
    const count =
      goalAnswer?.count && goalAnswer.count > 0 ? goalAnswer.count : counts[counts.length - 1]!;
    const target = collectTarget(place, answers.place);
    win = { type: 'collect', target, count };
    draft.flavor.collectibles = kid([{ name: target }]);
  } else if (goal?.win === 'reach-goal') {
    win = { type: 'reach-goal', target: goal.target! };
  } else if (goal?.win === 'survive') {
    win = { type: 'survive', seconds: SURVIVE_SECONDS };
    // Something has to be dangerous to survive.
    if (!extras.some((e) => e.type === 'hazard' || e.type === 'enemy'))
      extras = [...extras.filter((e) => e.type !== 'none'), card(EXTRAS, 'spikes')!];
  } else if (goal?.win === 'just-play') {
    win = { type: 'just-play' };
    // Something to pick up along the way, for the score.
    draft.flavor.collectibles = kid([{ name: collectTarget(place, answers.place) }]);
  }
  if (win) draft.core.win = kid(win);
  else if (text(answers.goal)) needsPixel.push('goal');

  const dangers = extras.filter((e) => e.type === 'hazard' || e.type === 'enemy');
  const hazards = dangers
    .filter((e) => e.type === 'hazard')
    .map((e) => ({ name: DANGER_NAME[e.id]! }));
  const enemies = dangers
    .filter((e) => e.type === 'enemy')
    .map((e) => ({ name: DANGER_NAME[e.id]!, behavior: e.behavior! }));
  const helpers = extras
    .filter((e) => e.type === 'helper')
    .map((e) => ({ name: HELPER_NAME[e.id]!, effect: e.effect! }));
  if (hazards.length) draft.flavor.hazards = extrasSource(hazards);
  if (enemies.length) draft.flavor.enemies = extrasSource(enemies);
  if (helpers.length) draft.flavor.powerUps = extrasSource(helpers);
  const lose: LoseCondition = dangers.length
    ? { type: 'lives', lives: little ? 5 : 3, loseLifeOn: dangers.map((e) => DANGER_NAME[e.id]!) }
    : { type: 'none' };
  // Lose follows from the dangers: the kid's choice when they picked them (or "no dangers").
  draft.core.lose = extrasSource(lose);

  // The goal in plain words: "jump on platforms in the forest and collect 10 stars".
  if (kind && win) {
    const winWords =
      win.type === 'collect'
        ? `collect ${win.count} ${plural(win.target)}`
        : win.type === 'reach-goal'
          ? `get to the ${win.target}`
          : `stay safe for ${SURVIVE_SECONDS} seconds`;
    // "Just play": "explore in the forest, just for fun".
    draft.core.goal = kid(
      (win.type === 'just-play'
        ? `${kind.doing} ${place?.in ?? ''}, just for fun`
        : `${kind.doing} ${place?.in ?? ''} and ${winWords}`
      )
        .replace(/\s+/g, ' ')
        .replace(' ,', ',')
        .trim(),
    );
  } else if (text(answers.goal)) {
    draft.core.goal = kid(text(answers.goal)!);
  }
  // The pet and fun things (a tap, or the kid's words).
  const worldCards = { pet: WORLD_PETS, fun: WORLD_FUN };
  for (const id of ['pet', 'fun'] as const) {
    const answer = answers[id];
    if (!answer) continue;
    const words =
      'text' in answer
        ? text(answer)
        : picked(answer)
            .map((c) => worldCards[id].find((w) => w.id === c)?.label.toLowerCase())
            .filter(Boolean)
            .join(', ');
    if (words) draft.notes.push(kid(`${WORLD_NOTES[id]} ${words}`));
  }
  const madeLook = answers.place && 'text' in answers.place ? answers.place.look : undefined;
  if (madeLook?.things.length)
    draft.notes.push(kid(`${WORLD_NOTES.things} ${madeLook.things.join(', ')}`));
  draft.flavor.difficulty = assumed(little ? 'easy' : 'medium');
  // A name until the Game Director picks a better one: "Fox's Forest Adventure".
  if (hero && place) draft.flavor.title = assumed(guidedTitle(hero.label, place.id));

  return { draft, needsPixel: [...new Set(needsPixel)] };
}

/**
 * The answers with a made world's look (what to collect, its key things) on the kid's words for
 * the place. Unchanged if the place wasn't answered in words.
 */
export function withPlaceLook(
  answers: GuidedAnswers,
  look: { collect: string; things: string[] },
): GuidedAnswers {
  const place = answers.place;
  if (!place || !('text' in place)) return answers;
  return { ...answers, place: { ...place, look } };
}
