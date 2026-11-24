/**
 * Guided cards for worlds (Stage 4, picture first): the kid taps a card on each step (your world,
 * you, your pet, your home, what you collect, a secret place, something fun), and the answers make
 * a world description in plain code (`worldFromAnswers`), a stand-in for the Game Director until
 * it designs worlds from the chosen picture. Kids aged 5-7 answer the first four steps; the rest
 * are picked to fit.
 *
 * Every card offers only what the world player can draw with real art: models in the library
 * (`assets/packs`) or generated ones (`assets/generated/models`). A test checks every thing a card
 * can put in a world resolves to real art. Add cards as the art grows.
 */
import { validateWorld, type GameMood, type World, type WorldSky } from '@sparkplay/spec';
import { ageBand } from './prompt.js';

export type WorldStepId = 'world' | 'you' | 'pet' | 'home' | 'collect' | 'secret' | 'fun';

/** One card: `picture` is `model:<pack>/<id>` (`generated` for generated models) or `icon:<id>`. */
export interface WorldCard {
  id: string;
  label: string;
  picture: string;
}

interface Area {
  id: string;
  name: string;
  things: string[];
}

/** A place a world can be: everything the first land (or the secret land) needs. */
interface PlaceCard extends WorldCard {
  ground: string;
  sky: WorldSky;
  mood: GameMood;
  areas: Area[];
  scenery: string[];
  edge: string[];
  /** Animals that live here in the wild (things the library can draw). */
  wild: string[];
  portal: string;
}

interface WorldPlaceCard extends PlaceCard {
  /** Picked for kids who skip the later steps. */
  collect: string;
  secret: string;
  fun: string;
  /** Homes to buy later, and furniture, in this world's style. */
  homes: string[];
  furniture: { category: string; things: string[] }[];
}

interface ThingCard extends WorldCard {
  thing: string;
}

const model = (ref: string) => `model:${ref}`;

export const WORLD_PLACES: readonly WorldPlaceCard[] = [
  {
    id: 'town',
    label: 'Sunny town',
    picture: model('kenney-nature/tree-default'),
    ground: 'grass',
    sky: 'day',
    mood: 'bright',
    areas: [
      { id: 'plaza', name: 'Town Square', things: ['bench', 'lantern', 'flower'] },
      { id: 'farm', name: 'The Farm', things: ['pumpkin', 'carrot', 'fence'] },
      { id: 'park', name: 'The Park', things: ['tree', 'bush', 'log'] },
      { id: 'market', name: 'The Market', things: ['crate', 'barrel', 'chest'] },
    ],
    scenery: ['tree', 'pine tree', 'bush', 'flower', 'rock', 'log'],
    edge: ['pine tree'],
    wild: ['fox', 'deer', 'bunny', 'pig', 'cow'],
    portal: 'magic door',
    collect: 'coin',
    secret: 'sky',
    fun: 'catch',
    homes: ['tower', 'mushroom'],
    furniture: [
      { category: 'beds', things: ['shell bed', 'hammock'] },
      { category: 'seats', things: ['sofa', 'chair', 'bench'] },
      { category: 'tables', things: ['table', 'shelf', 'chest'] },
      { category: 'lights', things: ['lantern', 'pearl lamp'] },
      { category: 'fun', things: ['rug', 'mirror', 'flower', 'pumpkin'] },
    ],
  },
  {
    id: 'forest',
    label: 'Mushroom forest',
    picture: model('kenney-nature/mushroom-red'),
    ground: 'grass',
    sky: 'sunset',
    mood: 'cozy',
    areas: [
      { id: 'clearing', name: 'The Clearing', things: ['mushroom', 'campfire', 'log'] },
      { id: 'grove', name: 'Old Grove', things: ['tree', 'mushroom', 'flower'] },
      { id: 'stream', name: 'The Stream', things: ['bridge', 'rock', 'log'] },
      { id: 'lookout', name: 'The Lookout', things: ['tower', 'flag'] },
    ],
    scenery: ['tree', 'pine tree', 'mushroom', 'bush', 'flower', 'rock'],
    edge: ['pine tree'],
    wild: ['fox', 'deer', 'owl', 'beaver', 'bee', 'monkey'],
    portal: 'magic door',
    collect: 'jewel',
    secret: 'cave',
    fun: 'find',
    homes: ['tower', 'cave'],
    furniture: [
      { category: 'beds', things: ['hammock', 'shell bed'] },
      { category: 'seats', things: ['log', 'rock seat', 'sofa'] },
      { category: 'tables', things: ['table', 'shelf'] },
      { category: 'lights', things: ['lantern', 'campfire'] },
      { category: 'fun', things: ['rug', 'mushroom', 'chest'] },
    ],
  },
  {
    id: 'reef',
    label: 'Under the sea',
    picture: model('generated/coral'),
    ground: 'sand',
    sky: 'underwater',
    mood: 'calm',
    areas: [
      { id: 'plaza', name: 'Shell Plaza', things: ['giant shell', 'coral arch', 'bench'] },
      { id: 'garden', name: 'Sea Garden', things: ['coral', 'starfish', 'seaweed'] },
      { id: 'wreck', name: 'Old Shipwreck', things: ['shipwreck', 'barrel', 'chest'] },
      { id: 'bubbles', name: 'Bubble Rocks', things: ['bubble', 'rock arch', 'kelp'] },
    ],
    scenery: ['coral', 'seaweed', 'starfish', 'kelp', 'rock'],
    edge: ['big wave'],
    wild: ['crab', 'fish', 'octopus', 'jellyfish', 'dolphin', 'otter'],
    portal: 'bubble gate',
    collect: 'shell',
    secret: 'lagoon',
    fun: 'catch',
    homes: ['shipwreck', 'giant shell'],
    furniture: [
      { category: 'beds', things: ['shell bed', 'clam bed', 'hammock'] },
      { category: 'seats', things: ['sofa', 'rock seat'] },
      { category: 'tables', things: ['shelf', 'chest'] },
      { category: 'lights', things: ['pearl lamp', 'glowing jellyfish lamp', 'lantern'] },
      { category: 'fun', things: ['bubble machine', 'mirror', 'rug', 'coral'] },
    ],
  },
  {
    id: 'space',
    label: 'Space station',
    picture: model('kenney-space/astronaut-a'),
    ground: 'metal floor',
    sky: 'space',
    mood: 'space',
    areas: [
      { id: 'dock', name: 'Rover Dock', things: ['rover', 'satellite dish', 'crate'] },
      { id: 'lab', name: 'The Lab', things: ['computer', 'table', 'chair'] },
      { id: 'craters', name: 'Crater Field', things: ['meteor', 'crystal', 'rock'] },
      { id: 'garden', name: 'Star Garden', things: ['bush', 'flower', 'crystal'] },
    ],
    scenery: ['meteor', 'crystal', 'container', 'barrel', 'rock'],
    edge: ['satellite dish'],
    wild: ['alien', 'cat', 'bunny', 'monkey'],
    portal: 'teleporter',
    collect: 'star',
    secret: 'moon',
    fun: 'race',
    homes: ['container', 'tower'],
    furniture: [
      { category: 'beds', things: ['hammock', 'shell bed'] },
      { category: 'seats', things: ['chair', 'sofa'] },
      { category: 'tables', things: ['table', 'shelf'] },
      { category: 'tech', things: ['computer', 'satellite dish'] },
      { category: 'fun', things: ['rug', 'crystal', 'lantern'] },
    ],
  },
  {
    id: 'castle',
    label: 'Castle hill',
    picture: model('kenney-castle/tower-square'),
    ground: 'grass',
    sky: 'day',
    mood: 'adventure',
    areas: [
      { id: 'courtyard', name: 'The Courtyard', things: ['tower', 'flag', 'bench'] },
      { id: 'gate', name: 'Castle Gate', things: ['gate', 'castle wall', 'flag'] },
      { id: 'garden', name: 'Royal Garden', things: ['flower', 'bush', 'tree'] },
      { id: 'stable', name: 'The Stable', things: ['fence', 'log', 'barrel'] },
    ],
    scenery: ['tree', 'bush', 'rock', 'flower', 'log'],
    edge: ['tower'],
    wild: ['dragon', 'unicorn', 'pig', 'cow', 'deer'],
    portal: 'castle gate',
    collect: 'jewel',
    secret: 'cave',
    fun: 'find',
    homes: ['tower', 'cave'],
    furniture: [
      { category: 'beds', things: ['shell bed', 'hammock'] },
      { category: 'seats', things: ['sofa', 'chair', 'bench'] },
      { category: 'tables', things: ['table', 'shelf', 'chest'] },
      { category: 'lights', things: ['lantern', 'campfire'] },
      { category: 'fun', things: ['rug', 'mirror', 'flag'] },
    ],
  },
  {
    id: 'snow',
    label: 'Snowy hills',
    picture: model('kenney-cube-pets/animal-penguin'),
    ground: 'snow',
    sky: 'snow',
    mood: 'calm',
    areas: [
      { id: 'village', name: 'Snow Village', things: ['pine tree', 'lantern', 'bench'] },
      { id: 'slope', name: 'Big Slope', things: ['flag', 'rock', 'log'] },
      { id: 'camp', name: 'Ice Camp', things: ['campfire', 'crate', 'barrel'] },
    ],
    scenery: ['pine tree', 'rock', 'log', 'bush'],
    edge: ['pine tree'],
    wild: ['penguin', 'fox', 'bunny', 'deer'],
    portal: 'ice gate',
    collect: 'crystal',
    secret: 'sky',
    fun: 'race',
    homes: ['cave', 'tower'],
    furniture: [
      { category: 'beds', things: ['hammock', 'shell bed'] },
      { category: 'seats', things: ['sofa', 'chair'] },
      { category: 'tables', things: ['table', 'shelf'] },
      { category: 'warm', things: ['campfire', 'lantern'] },
      { category: 'fun', things: ['rug', 'mirror', 'chest'] },
    ],
  },
  // Ready worlds added for the one make-a-game journey (2026-11-23), so every place a game can
  // happen in is also a world the world player can show.
  {
    id: 'jungle',
    label: 'Jungle',
    picture: model('kenney-nature/tree-palm'),
    ground: 'grass',
    sky: 'day',
    mood: 'adventure',
    areas: [
      { id: 'camp', name: 'Jungle Camp', things: ['palm tree', 'campfire', 'chest'] },
      { id: 'ruins', name: 'Old Ruins', things: ['rock arch', 'rock', 'bush'] },
      { id: 'river', name: 'The River', things: ['bridge', 'log', 'rock'] },
      { id: 'treetops', name: 'The Treetops', things: ['tower', 'flag', 'palm tree'] },
    ],
    scenery: ['palm tree', 'bush', 'flower', 'rock'],
    edge: ['palm tree'],
    wild: ['monkey', 'parrot', 'tiger', 'elephant'],
    portal: 'magic door',
    collect: 'jewel',
    secret: 'cave',
    fun: 'find',
    homes: ['tower', 'cave'],
    furniture: [
      { category: 'beds', things: ['hammock', 'shell bed'] },
      { category: 'seats', things: ['log', 'rock seat', 'sofa'] },
      { category: 'tables', things: ['table', 'shelf', 'chest'] },
      { category: 'lights', things: ['lantern', 'campfire'] },
      { category: 'fun', things: ['rug', 'flower', 'chest'] },
    ],
  },
  {
    id: 'beach',
    label: 'Sunny beach',
    picture: model('generated/shell'),
    ground: 'sand',
    sky: 'day',
    mood: 'bright',
    areas: [
      { id: 'boardwalk', name: 'The Boardwalk', things: ['bench', 'lantern', 'flag'] },
      { id: 'pools', name: 'Rock Pools', things: ['starfish', 'shell', 'rock'] },
      { id: 'grove', name: 'Palm Grove', things: ['palm tree', 'chest', 'bush'] },
      { id: 'lookout', name: 'The Lookout', things: ['tower', 'flag'] },
    ],
    scenery: ['palm tree', 'rock', 'shell', 'starfish'],
    edge: ['big wave'],
    wild: ['crab', 'parrot', 'dolphin', 'turtle'],
    portal: 'magic door',
    collect: 'shell',
    secret: 'lagoon',
    fun: 'race',
    homes: ['shipwreck', 'giant shell'],
    furniture: [
      { category: 'beds', things: ['hammock', 'shell bed'] },
      { category: 'seats', things: ['sofa', 'chair', 'bench'] },
      { category: 'tables', things: ['table', 'shelf', 'chest'] },
      { category: 'lights', things: ['lantern', 'pearl lamp'] },
      { category: 'fun', things: ['rug', 'mirror', 'shell'] },
    ],
  },
  {
    id: 'meadow',
    label: 'Flower meadow',
    picture: model('kenney-cube-pets/animal-bunny'),
    ground: 'grass',
    sky: 'day',
    mood: 'bright',
    areas: [
      { id: 'flowers', name: 'Flower Field', things: ['flower', 'bush', 'fence'] },
      { id: 'pond', name: 'The Pond', things: ['rock', 'log', 'flower'] },
      { id: 'orchard', name: 'The Orchard', things: ['tree', 'carrot', 'pumpkin'] },
      { id: 'hill', name: 'Sunny Hill', things: ['bench', 'flag', 'tree'] },
    ],
    scenery: ['flower', 'bush', 'tree', 'rock'],
    edge: ['tree'],
    wild: ['bunny', 'bee', 'deer', 'chick', 'pig'],
    portal: 'magic door',
    collect: 'star',
    secret: 'sky',
    fun: 'catch',
    homes: ['mushroom', 'tower'],
    furniture: [
      { category: 'beds', things: ['shell bed', 'hammock'] },
      { category: 'seats', things: ['sofa', 'chair', 'bench'] },
      { category: 'tables', things: ['table', 'shelf', 'chest'] },
      { category: 'lights', things: ['lantern', 'pearl lamp'] },
      { category: 'fun', things: ['rug', 'mirror', 'flower', 'pumpkin'] },
    ],
  },
  {
    id: 'sky',
    label: 'Sky islands',
    picture: model('kenney-platformer-3d/star'),
    ground: 'cloud',
    sky: 'day',
    mood: 'bright',
    areas: [
      { id: 'top', name: 'Cloud Top', things: ['star', 'flower', 'bench'] },
      { id: 'garden', name: 'Sky Garden', things: ['flower', 'bush', 'tree'] },
      { id: 'bridge', name: 'Cloud Bridge', things: ['bridge', 'flag', 'lantern'] },
      { id: 'tower', name: 'Wind Tower', things: ['tower', 'flag', 'star'] },
    ],
    scenery: ['flower', 'bush', 'star'],
    edge: ['tree'],
    wild: ['unicorn', 'parrot', 'bee'],
    portal: 'magic door',
    collect: 'star',
    secret: 'moon',
    fun: 'race',
    homes: ['tower', 'mushroom'],
    furniture: [
      { category: 'beds', things: ['shell bed', 'hammock'] },
      { category: 'seats', things: ['sofa', 'chair', 'bench'] },
      { category: 'tables', things: ['table', 'shelf', 'chest'] },
      { category: 'lights', things: ['lantern', 'pearl lamp'] },
      { category: 'fun', things: ['rug', 'mirror', 'flower'] },
    ],
  },
];

/** The secret place: the second land, opened at level 2. */
export const SECRET_PLACES: readonly PlaceCard[] = [
  {
    id: 'sky',
    label: 'Sky island',
    picture: model('kenney-platformer-3d/star'),
    ground: 'cloud',
    sky: 'day',
    mood: 'bright',
    areas: [
      { id: 'top', name: 'Cloud Top', things: ['star', 'flower', 'bench'] },
      { id: 'garden', name: 'Sky Garden', things: ['flower', 'bush', 'tree'] },
    ],
    scenery: ['flower', 'bush', 'star'],
    edge: ['tree'],
    wild: ['unicorn', 'parrot', 'bee'],
    portal: 'magic door',
  },
  {
    id: 'cave',
    label: 'Crystal cave',
    picture: model('generated/crystal'),
    ground: 'rock',
    sky: 'night',
    mood: 'calm',
    areas: [
      { id: 'hall', name: 'Crystal Hall', things: ['crystal', 'chest', 'lantern'] },
      { id: 'arch', name: 'Stone Arch', things: ['rock arch', 'crystal', 'mushroom'] },
    ],
    scenery: ['crystal', 'rock', 'mushroom'],
    edge: ['rock'],
    wild: ['owl', 'dragon', 'caterpillar'],
    portal: 'magic door',
  },
  {
    id: 'moon',
    label: 'The moon',
    picture: model('generated/moon'),
    ground: 'moon rock',
    sky: 'space',
    mood: 'space',
    areas: [
      { id: 'base', name: 'Moon Base', things: ['rover', 'satellite dish', 'flag'] },
      { id: 'craters', name: 'Big Craters', things: ['meteor', 'crystal'] },
    ],
    scenery: ['meteor', 'rock', 'crystal'],
    edge: ['meteor'],
    wild: ['alien', 'bunny'],
    portal: 'teleporter',
  },
  {
    id: 'lagoon',
    label: 'Glowing lagoon',
    picture: model('generated/jellyfish'),
    ground: 'sand',
    sky: 'underwater',
    mood: 'calm',
    areas: [
      { id: 'pool', name: 'Moon Pool', things: ['moon pool', 'crystal', 'pearl'] },
      { id: 'clams', name: 'Clam Garden', things: ['giant clam', 'coral'] },
    ],
    scenery: ['coral', 'kelp', 'starfish'],
    edge: ['big wave'],
    wild: ['narwhal', 'manta ray', 'whale'],
    portal: 'bubble gate',
  },
  {
    id: 'jungle',
    label: 'Jungle island',
    picture: model('kenney-nature/tree-palm'),
    ground: 'grass',
    sky: 'day',
    mood: 'adventure',
    areas: [
      { id: 'camp', name: 'Jungle Camp', things: ['palm tree', 'campfire', 'chest'] },
      { id: 'ruins', name: 'Old Ruins', things: ['rock arch', 'rock', 'bush'] },
    ],
    scenery: ['palm tree', 'bush', 'flower', 'rock'],
    edge: ['palm tree'],
    wild: ['dinosaur', 'monkey', 'parrot', 'tiger', 'elephant'],
    portal: 'magic door',
  },
];

export const WORLD_YOU: readonly ThingCard[] = [
  {
    id: 'girl',
    label: 'A girl',
    picture: model('kenney-characters/character-girl'),
    thing: 'girl',
  },
  { id: 'boy', label: 'A boy', picture: model('kenney-characters/character-boy'), thing: 'boy' },
  { id: 'mermaid', label: 'A mermaid', picture: model('generated/mermaid'), thing: 'mermaid' },
  { id: 'knight', label: 'A knight', picture: model('generated/knight'), thing: 'knight' },
  {
    id: 'astronaut',
    label: 'An astronaut',
    picture: model('kenney-space/astronaut-a'),
    thing: 'astronaut',
  },
  {
    id: 'robot',
    label: 'A robot',
    picture: model('kenney-characters/character-cyborg'),
    thing: 'cyborg',
  },
  { id: 'fox', label: 'A fox', picture: model('kenney-cube-pets/animal-fox'), thing: 'fox' },
];

export const WORLD_PETS: readonly ThingCard[] = [
  { id: 'cat', label: 'A cat', picture: model('kenney-cube-pets/animal-cat'), thing: 'cat' },
  { id: 'dog', label: 'A dog', picture: model('kenney-cube-pets/animal-dog'), thing: 'dog' },
  {
    id: 'bunny',
    label: 'A bunny',
    picture: model('kenney-cube-pets/animal-bunny'),
    thing: 'bunny',
  },
  { id: 'dragon', label: 'A dragon', picture: model('generated/dragon'), thing: 'dragon' },
  { id: 'unicorn', label: 'A unicorn', picture: model('generated/unicorn'), thing: 'unicorn' },
  { id: 'owl', label: 'An owl', picture: model('generated/owl'), thing: 'owl' },
  {
    id: 'penguin',
    label: 'A penguin',
    picture: model('kenney-cube-pets/animal-penguin'),
    thing: 'penguin',
  },
  {
    id: 'panda',
    label: 'A panda',
    picture: model('kenney-cube-pets/animal-panda'),
    thing: 'panda',
  },
  { id: 'seahorse', label: 'A seahorse', picture: model('generated/seahorse'), thing: 'seahorse' },
  { id: 'turtle', label: 'A turtle', picture: model('generated/turtle'), thing: 'turtle' },
];

interface HomeCard extends ThingCard {
  name: string;
}

export const WORLD_HOMES: readonly HomeCard[] = [
  {
    id: 'mushroom',
    label: 'A mushroom house',
    picture: model('kenney-nature/mushroom-red'),
    thing: 'mushroom',
    name: 'Mushroom House',
  },
  {
    id: 'tower',
    label: 'A castle tower',
    picture: model('kenney-castle/tower-square'),
    thing: 'tower',
    name: 'Castle Tower',
  },
  {
    id: 'coral',
    label: 'A coral cottage',
    picture: model('generated/coral-house'),
    thing: 'coral house',
    name: 'Coral Cottage',
  },
  {
    id: 'shell',
    label: 'A giant shell',
    picture: model('generated/giant-shell'),
    thing: 'giant shell',
    name: 'Shell House',
  },
  {
    id: 'cave',
    label: 'A cozy cave',
    picture: model('generated/cave'),
    thing: 'cave',
    name: 'Cozy Cave',
  },
  {
    id: 'ship',
    label: 'A shipwreck',
    picture: model('generated/shipwreck'),
    thing: 'shipwreck',
    name: 'Old Shipwreck',
  },
];

interface CollectCard extends ThingCard {
  /** The money's name. */
  coins: string;
}

export const WORLD_COLLECT: readonly CollectCard[] = [
  {
    id: 'coin',
    label: 'Coins',
    picture: model('kenney-platformer-3d/coin-gold'),
    thing: 'coin',
    coins: 'Coins',
  },
  {
    id: 'star',
    label: 'Stars',
    picture: model('kenney-platformer-3d/star'),
    thing: 'star',
    coins: 'Stars',
  },
  {
    id: 'jewel',
    label: 'Gems',
    picture: model('kenney-platformer-3d/jewel'),
    thing: 'jewel',
    coins: 'Gems',
  },
  {
    id: 'shell',
    label: 'Shells',
    picture: model('generated/shell'),
    thing: 'shell',
    coins: 'Shells',
  },
  {
    id: 'pearl',
    label: 'Pearls',
    picture: model('generated/pearl'),
    thing: 'pearl',
    coins: 'Pearls',
  },
  {
    id: 'crystal',
    label: 'Crystals',
    picture: model('generated/crystal'),
    thing: 'crystal',
    coins: 'Crystals',
  },
];

/** Something fun to do: timed games from the world player's templates. */
interface FunCard extends WorldCard {
  template: 'catch' | 'find' | 'race';
  name: string;
  /** What it's played with ("coins" means the world's coins). */
  thing: string;
  seconds: number;
}

export const WORLD_FUN: readonly FunCard[] = [
  {
    id: 'catch',
    label: 'Catch falling things',
    picture: 'icon:fun-catch',
    template: 'catch',
    name: 'Falling Treasure',
    thing: 'coins',
    seconds: 45,
  },
  {
    id: 'find',
    label: 'Find hidden treasure',
    picture: 'icon:fun-find',
    template: 'find',
    name: 'Treasure Hunt',
    thing: 'chest',
    seconds: 75,
  },
  {
    id: 'race',
    label: 'Race past the flags',
    picture: 'icon:fun-race',
    template: 'race',
    name: 'Flag Race',
    thing: 'flag',
    seconds: 45,
  },
];
export const MAX_FUN = 2;

const QUESTION: Record<WorldStepId, string> = {
  world: 'Where is your world?',
  you: 'Who are you?',
  pet: 'Who follows you around?',
  home: "What's your home like?",
  collect: 'What do you collect?',
  secret: 'Where does the magic door go?',
  fun: 'What fun things can you do? Pick up to two!',
};

/** A kid's answer to a step: cards they tapped (a surprise counts), or their own words. */
export type WorldAnswer = { pick: string[]; surprise?: boolean; open?: boolean } | { text: string };
export type WorldAnswers = Partial<Record<WorldStepId, WorldAnswer>>;

export interface WorldStepView {
  id: WorldStepId;
  question: string;
  cards: WorldCard[];
  /** Up to this many may be picked (1 = pick one). */
  pickUpTo: number;
}

const strip = ({ id, label, picture }: WorldCard): WorldCard => ({ id, label, picture });
const CARDS: Record<WorldStepId, readonly WorldCard[]> = {
  world: WORLD_PLACES,
  you: WORLD_YOU,
  pet: WORLD_PETS,
  home: WORLD_HOMES,
  collect: WORLD_COLLECT,
  secret: SECRET_PLACES,
  fun: WORLD_FUN,
};

/** The steps this kid answers (5-7: the first four; the rest are picked to fit their world). */
export function worldStepsFor(age: number): WorldStepId[] {
  const steps: WorldStepId[] = ['world', 'you', 'pet', 'home'];
  return ageBand(age) === 'little' ? steps : [...steps, 'collect', 'secret', 'fun'];
}

export function worldStep(id: WorldStepId): WorldStepView {
  return {
    id,
    question: QUESTION[id],
    cards: CARDS[id].map(strip),
    pickUpTo: id === 'fun' ? MAX_FUN : 1,
  };
}

/** "Surprise me": one card (one or two fun things), picked with `random` (0 to 1). */
export function worldSurprise(id: WorldStepId, random: () => number): WorldAnswer {
  const cards = CARDS[id];
  const pick = () => cards[Math.floor(random() * cards.length) % cards.length]!.id;
  if (id !== 'fun') return { pick: [pick()], surprise: true };
  const a = pick();
  const b = pick();
  return { pick: a === b ? [a] : [a, b], surprise: true };
}

/** The answers with a card tapped (or untapped, for fun things, which allow two). */
export function worldToggle(answers: WorldAnswers, id: WorldStepId, cardId: string): WorldAnswers {
  if (id !== 'fun') return { ...answers, [id]: { pick: [cardId] } };
  const now = picked(answers.fun);
  if (now.includes(cardId))
    return { ...answers, fun: { pick: now.filter((c) => c !== cardId), open: true } };
  return now.length >= MAX_FUN
    ? answers
    : { ...answers, fun: { pick: [...now, cardId], open: true } };
}

/** The next step to answer, or null when all are answered (fun closed with "That's it"). */
export function worldNextStep(age: number, answers: WorldAnswers): WorldStepId | null {
  for (const id of worldStepsFor(age)) {
    const a = answers[id];
    if (!a) return id;
    if ('text' in a) continue;
    if (a.open || a.pick.length === 0) return id;
    const ids = new Set(CARDS[id].map((c) => c.id));
    if (!a.pick.every((c) => ids.has(c))) return id;
  }
  return null;
}

const picked = (a: WorldAnswer | undefined) => (a && 'pick' in a ? a.pick : []);

/**
 * A card from the kid's own words, until Pixel's model reads them: the card whose label or thing
 * shares a word with what they said ("a fluffy bunny" is the bunny), else none.
 */
export function cardFromWords(id: WorldStepId, text: string): string | undefined {
  const words = new Set(text.toLowerCase().match(/[a-z]+/g) ?? []);
  const singular = (w: string) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
  for (const c of CARDS[id]) {
    const own =
      `${c.id} ${c.label} ${'thing' in c ? String(c.thing) : ''}`.toLowerCase().match(/[a-z]+/g) ??
      [];
    if (
      own.some(
        (w) =>
          w.length > 2 &&
          (words.has(w) || words.has(`${w}s`) || [...words].map(singular).includes(w)),
      )
    )
      return c.id;
  }
  return undefined;
}

function choose<T extends WorldCard>(
  list: readonly T[],
  answer: WorldAnswer | undefined,
  id: WorldStepId,
  fallback: string,
): T {
  const wanted = answer && 'text' in answer ? cardFromWords(id, answer.text) : picked(answer)[0];
  return list.find((c) => c.id === wanted) ?? list.find((c) => c.id === fallback) ?? list[0]!;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const title = (s: string) => s.replace(/(^|\s)\S/g, (c) => c.toUpperCase());

/**
 * The world the answers describe, in plain code: the chosen place as the first land with its
 * areas, scenery and wild animals; the secret place as the second land (level 2); you, your pet
 * (with two more starters from the place), your home (and the place's homes to buy), the coins,
 * the fun things, the shop and levels. Always fits the world format (`validateWorld`).
 */
export function worldFromAnswers(answers: WorldAnswers, name?: string): World {
  const place = choose(WORLD_PLACES, answers.world, 'world', 'town');
  const you = choose(WORLD_YOU, answers.you, 'you', 'girl');
  const pet = choose(WORLD_PETS, answers.pet, 'pet', 'cat');
  const home = choose(WORLD_HOMES, answers.home, 'home', 'mushroom');
  const collect = choose(WORLD_COLLECT, answers.collect, 'collect', place.collect);
  let secret = choose(SECRET_PLACES, answers.secret, 'secret', place.secret);
  const funIds = answers.fun
    ? 'text' in answers.fun
      ? [cardFromWords('fun', answers.fun.text) ?? place.fun]
      : answers.fun.pick
    : [place.fun];
  const fun = WORLD_FUN.filter((f) => funIds.includes(f.id));

  // Two lands of the same place would be dull: then the secret place is the world's own pick.
  if (secret.ground === place.ground && secret.sky === place.sky)
    secret =
      SECRET_PLACES.find((s) => s.id !== secret.id && s.id === place.secret) ??
      SECRET_PLACES.find((s) => s.id !== secret.id)!;

  const worldTitle = name
    ? `${name}'s ${place.label.replace(/^(a|an|the) /i, '')}`
    : title(place.label);
  const land = (p: PlaceCard, id: string, level: number) => ({
    id,
    name: title(p.label),
    ground: p.ground,
    mood: p.mood,
    sky: p.sky,
    opensAtLevel: level,
    areas: p.areas.map((a) => ({ ...a })),
    scenery: [...p.scenery],
    edge: [...p.edge],
    pickups: 10,
  });
  const home1 = slug(place.id);
  const home2 = slug(secret.id);

  // Starter pets: yours, then two of the place's animals everyone has.
  const starters = [pet.thing, ...place.wild.filter((w) => w !== pet.thing).slice(0, 2)];
  const wildHere = place.wild.filter((w) => !starters.includes(w));
  const wildThere = secret.wild.filter((w) => !starters.includes(w) && !wildHere.includes(w));
  const species = [
    ...starters.map((t) => ({ id: slug(t), name: title(t), thing: t, rare: false })),
    ...wildHere.map((t, i) => ({
      id: slug(t),
      name: title(t),
      thing: t,
      land: home1,
      rare: i === wildHere.length - 1 && wildHere.length > 1,
      ...(!(i === wildHere.length - 1 && wildHere.length > 1) && { price: 25 }),
    })),
    ...wildThere.map((t, i) => ({
      id: slug(t),
      name: title(t),
      thing: t,
      land: home2,
      rare: i === wildThere.length - 1 && wildThere.length > 1,
      ...(!(i === wildThere.length - 1 && wildThere.length > 1) && { price: 45 }),
    })),
  ];

  const toBuy = place.homes
    .filter((h) => h !== home.thing)
    .slice(0, 2)
    .map((h, i) => ({
      id: `home-${slug(h)}`,
      name: title(WORLD_HOMES.find((c) => c.thing === h)?.name ?? h),
      looks: [h],
      rooms: [{ name: 'Main Room' }],
      capacity: 50,
      price: 1500 + i * 1000,
      opensAtLevel: 6 + i * 3,
    }));
  const homeKinds = [
    {
      id: 'home',
      name: home.name,
      looks: [home.thing],
      rooms: [{ name: 'Main Room' }, { name: 'Bedroom', price: 300, opensAtLevel: 3 }],
      capacity: 40,
    },
    ...toBuy,
  ];

  const activities = [
    {
      id: 'collect',
      name: `${collect.coins} Hunt`,
      template: 'collect' as const,
      things: [collect.thing],
    },
    ...fun.map((f) => ({
      id: f.id,
      name: f.name,
      template: f.template,
      land: home1,
      things: [f.thing === 'coins' ? collect.thing : f.thing],
      seconds: f.seconds,
    })),
    { id: 'make-friends', name: 'Make Friends', template: 'befriend' as const, things: [] },
    { id: 'pet-care', name: 'Feed and Play', template: 'pet-care' as const, things: [] },
    { id: 'decorate', name: 'Decorate', template: 'decorate' as const, things: [] },
  ];

  const world = {
    version: 1,
    id: slug(worldTitle) || 'my-world',
    title: worldTitle.slice(0, 40),
    pitch: `${title(you.label)} in ${place.label.toLowerCase()} with ${pet.label.toLowerCase()}, collecting ${collect.coins.toLowerCase()}; ${secret.label.toLowerCase()} opens at level 2.`,
    mood: place.mood,
    player: you.thing,
    coins: { name: collect.coins, thing: collect.thing },
    lands: [land(place, home1, 1), land(secret, home2, 2)],
    portals: [{ from: home1, to: home2, looks: place.portal }],
    pets: { starters: starters.map(slug), species },
    homes: { starter: 'home', kinds: homeKinds, furniture: place.furniture },
    activities,
    shop: { lands: [home1], sells: ['furniture', 'clothes', 'homes', 'rooms', 'pets'] },
    levels: [
      { level: 2, opens: `land:${home2}` },
      ...fun.map((f, i) => ({ level: 2 + i, opens: `activity:${f.id}` })),
      ...toBuy.map((h) => ({ level: h.opensAtLevel, opens: `home:${h.id}` })),
    ],
    notPossible: [],
  };
  const result = validateWorld(world);
  if (!result.ok)
    throw new Error(`The cards made a world that doesn't fit: ${result.errors.join('; ')}`);
  return result.value;
}

/** Every thing any card can put in a world (to check each has real art). */
export function worldCardThings(): string[] {
  const things = new Set<string>();
  for (const p of [...WORLD_PLACES, ...SECRET_PLACES]) {
    for (const a of p.areas) a.things.forEach((t) => things.add(t));
    [...p.scenery, ...p.edge, ...p.wild].forEach((t) => things.add(t));
  }
  for (const p of WORLD_PLACES) {
    p.homes.forEach((t) => things.add(t));
    p.furniture.forEach((f) => f.things.forEach((t) => things.add(t)));
  }
  for (const c of [...WORLD_YOU, ...WORLD_PETS, ...WORLD_HOMES, ...WORLD_COLLECT])
    things.add(c.thing);
  for (const f of WORLD_FUN) if (f.thing !== 'coins') things.add(f.thing);
  return [...things].sort();
}
