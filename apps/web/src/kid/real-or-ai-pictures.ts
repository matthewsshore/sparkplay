/**
 * The pictures for Real photo or made by AI? (`components/real-or-ai.tsx`): real photos with free
 * licences from Wikimedia Commons, credited as their licences ask, and pictures drawn with
 * OpenAI's image model. Every picture is picked for kids: animals, nature and things, no people.
 * Each has one clue in two versions: short for 5-8 year olds, a little more for 9-12. The real
 * photos include a few things that look made up but are real, so "it looks strange" isn't
 * enough. How the set was made: `assets/real-or-ai/README.md`.
 */
export interface RealOrAiPicture {
  /** The file is `/real-or-ai/<id>.jpg`. */
  id: string;
  answer: 'real' | 'ai';
  /** What's in the picture, for screen readers. */
  alt: string;
  clue: { young: string; old: string };
  /** For real photos: who took it and its licence. */
  credit?: string;
}

const AI: RealOrAiPicture[] = [
  {
    id: 'ai-puppy',
    answer: 'ai',
    alt: 'A golden puppy on a beach',
    clue: {
      young: 'Count the legs! This puppy has five.',
      old: 'Count the paws on the sand: five! AI often gets the number of legs, paws or fingers wrong.',
    },
  },
  {
    id: 'ai-butterfly',
    answer: 'ai',
    alt: 'A butterfly on a pink flower',
    clue: {
      young: "The two wings don't match!",
      old: "Look at the wings. A real butterfly's wings match on both sides, like a mirror. These don't.",
    },
  },
  {
    id: 'ai-bicycle',
    answer: 'ai',
    alt: 'A red bicycle by a white fence',
    clue: {
      young: "Look at the wheels! Square wheels can't roll.",
      old: 'Look at the wheels: they are square! Real bike wheels have to be round to roll.',
    },
  },
  {
    id: 'ai-castle',
    answer: 'ai',
    alt: 'A castle on a cloud with stairs',
    clue: {
      young: "A castle on a cloud? Clouds can't hold a castle!",
      old: "Clouds are made of tiny drops of water, so they can't hold up a castle or a staircase.",
    },
  },
  {
    id: 'ai-cat-wings',
    answer: 'ai',
    alt: 'A cat with butterfly wings in a garden',
    clue: {
      young: "Cats don't have wings!",
      old: "Cats don't have butterfly wings. AI can mix two things together that never go together.",
    },
  },
  {
    id: 'ai-giraffe-teacup',
    answer: 'ai',
    alt: 'A tiny giraffe in a teacup',
    clue: {
      young: 'Giraffes are huge! One could never fit in a cup.',
      old: "A real giraffe is taller than a house. AI can make things any size, even sizes that can't happen.",
    },
  },
  {
    id: 'ai-goldfish',
    answer: 'ai',
    alt: 'A goldfish walking on a garden path',
    clue: {
      young: 'Fish live in water, and they have no legs!',
      old: 'Goldfish live in water and swim with their fins. No goldfish has legs.',
    },
  },
  {
    id: 'ai-island',
    answer: 'ai',
    alt: 'A grassy island floating over the sea',
    clue: {
      young: "Islands can't float in the sky!",
      old: "Rocks and earth are heavy, so an island can't float in the air. And where does the waterfall's water come from?",
    },
  },
  {
    id: 'ai-penguin-desert',
    answer: 'ai',
    alt: 'A penguin walking in a desert with cactuses',
    clue: {
      young: "Penguins don't live in hot deserts!",
      old: 'Some penguins live on warm beaches, but never in a cactus desert. AI put two places together.',
    },
  },
  {
    id: 'ai-strawberry-house',
    answer: 'ai',
    alt: 'A little house made from a giant strawberry',
    clue: {
      young: 'Strawberries are tiny. Nobody can live in one!',
      old: 'No strawberry grows big enough to be a house, and it would go squishy! AI loves to make things giant.',
    },
  },
  {
    id: 'ai-whale-sky',
    answer: 'ai',
    alt: 'A whale swimming in the clouds over fields',
    clue: {
      young: 'Whales swim in the sea, not in the sky!',
      old: "A whale weighs as much as 30 elephants. It swims in the sea and can't fly through the clouds.",
    },
  },
  {
    id: 'ai-zebra',
    answer: 'ai',
    alt: 'A zebra with rainbow stripes',
    clue: {
      young: 'Zebras are black and white, not rainbow!',
      old: 'Real zebras are only black and white. A rainbow zebra is made up.',
    },
  },
];

const credit = (who: string, licence: string) => `${who}, ${licence}, Wikimedia Commons`;

const REAL: RealOrAiPicture[] = [
  {
    id: 'real-fox',
    answer: 'real',
    alt: 'A red fox walking in deep snow',
    clue: {
      young: "Look at the snow on the fox's paws. Real photos have tiny details!",
      old: 'Look at the tiny details: snow on the paws and fur, every hair sharp. Real photos are full of little messy details.',
    },
    credit: credit('ClaudiaTen', 'CC BY-SA 4.0'),
  },
  {
    id: 'real-puppies',
    answer: 'real',
    alt: 'Two puppies playing on dry grass',
    clue: {
      young: 'Two real puppies playing! Four legs each, just right.',
      old: 'Count the legs: four each. The evening light and the shadows all fit together, like in real life.',
    },
    credit: credit('Basile Morin', 'CC BY-SA 4.0'),
  },
  {
    id: 'real-balloon',
    answer: 'real',
    alt: 'A hot air balloon in a blue sky with the moon',
    clue: {
      young: 'Hot air balloons are real! And so is the moon in the day sky.',
      old: 'Real hot air balloons float because hot air rises. You can often see the moon in the daytime too.',
    },
    credit: credit('Tomascastelazo', 'CC BY-SA 3.0'),
  },
  {
    id: 'real-peacock',
    answer: 'real',
    alt: 'A peacock showing its fan of tail feathers, seen from behind',
    clue: {
      young: 'Peacocks really have a giant fan of feathers!',
      old: "We're seeing this peacock from behind as it shows off its huge fan of tail feathers. Real things can look amazing too.",
    },
    credit: credit('Rick Obst', 'CC BY 2.0'),
  },
  {
    id: 'real-seadragon',
    answer: 'real',
    alt: 'A leafy sea dragon swimming',
    clue: {
      young: "It looks made up, but it's a real fish called a leafy sea dragon!",
      old: 'Tricky! The leafy sea dragon is a real fish from Australia. Its leafy flaps help it hide in seaweed.',
    },
    credit: credit('Wendy Rathey', 'CC BY 2.5'),
  },
  {
    id: 'real-turtle',
    answer: 'real',
    alt: 'A sea turtle swimming in deep blue water',
    clue: {
      young: 'Sea turtles really swim in the ocean!',
      old: 'Green sea turtles really swim up to the top of the water to breathe. The light in the water looks just right.',
    },
    credit: credit('Ppmh21', 'CC BY-SA 4.0'),
  },
  {
    id: 'real-axolotl',
    answer: 'real',
    alt: 'A pink axolotl with frilly gills',
    clue: {
      young: "It looks like a cartoon, but it's real! It's called an axolotl.",
      old: 'Tricky! Axolotls are real animals from lakes in Mexico. The frilly things on their heads are gills for breathing underwater.',
    },
    credit: credit('Henry Mühlpfordt', 'CC BY-SA 3.0'),
  },
  {
    id: 'real-glass-frog',
    answer: 'real',
    alt: 'A green frog with see-through skin',
    clue: {
      young: 'A see-through frog is real! It is called a glass frog.',
      old: 'Tricky! Glass frogs are real. Their skin is so thin you can almost see through it, which helps them hide on leaves.',
    },
    credit: credit('Guayasamin and others', 'CC BY-SA 4.0'),
  },
  {
    id: 'real-rainbow-tree',
    answer: 'real',
    alt: 'A tree trunk with green, orange and red bark',
    clue: {
      young: 'Nobody painted it! This tree really has rainbow bark.',
      old: "Tricky! The rainbow eucalyptus tree's bark peels off in strips, and the new bark underneath turns green, orange and red.",
    },
    credit: credit('Forest and Kim Starr', 'CC BY 3.0'),
  },
  {
    id: 'real-panda',
    answer: 'real',
    alt: 'A giant panda eating bamboo leaves',
    clue: {
      young: 'A real panda munching bamboo! Pandas eat it all day.',
      old: 'Giant pandas really are black and white, and they spend most of the day eating bamboo.',
    },
    credit: credit('MspreilsCN', 'CC BY 4.0'),
  },
  {
    id: 'real-cat',
    answer: 'real',
    alt: 'A tabby cat walking on snow',
    clue: {
      young: 'A real cat! Four legs, one tail, and snow on the ground.',
      old: 'Check the details: four legs, one tail, whiskers, and footprints in the snow. Everything matches.',
    },
    credit: credit('Von.grzanka', 'CC BY-SA 3.0'),
  },
  {
    id: 'real-rainbow',
    answer: 'real',
    alt: 'A double rainbow over green fields',
    clue: {
      young: 'Double rainbows are real! Look for one after the rain.',
      old: 'Double rainbows are real. Sunlight bounces twice inside raindrops, so the second rainbow has its colors the other way round.',
    },
    credit: credit('AnemoneProjectors', 'CC BY-SA 2.0'),
  },
];

export const REAL_OR_AI: readonly RealOrAiPicture[] = [...REAL, ...AI];
