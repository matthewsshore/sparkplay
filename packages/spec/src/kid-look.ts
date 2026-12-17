/**
 * The look a kid asked for in their own words (ROADMAP A6): "a black background", "make it
 * night", "a pink sky", "purple grass". Plain code reads it from the kid's chat (Pixel keeps it
 * as a note on the plan, `LOOK_NOTE`), the world they made and the plan's notes, and the
 * builder makes it win over every default (the Director's mood, a ready world's look, a theme's
 * sky). A kid in a real game asked for a black background and got a blue sky (2026-12-03).
 */

/** The kinds of light a kid can ask for by name (the SDK's look recipes of the same names). */
export const KID_LIGHTS = ['day', 'golden', 'night', 'underwater', 'space'] as const;
export type KidLight = (typeof KID_LIGHTS)[number];

/** A color the kid named: its word, the sky's color high up and where it meets the land. */
export interface KidColor {
  name: string;
  color: string;
  horizon: string;
}

export interface KidLook {
  light?: KidLight;
  /** The sky, or the background behind the game. */
  sky?: KidColor;
  /** The ground or grass. */
  ground?: KidColor;
}

/** Colors by the names kids use: the main color, and a lighter one for the horizon. */
const COLORS: Record<string, [string, string]> = {
  black: ['#000000', '#0b0b14'],
  dark: ['#0c0e1e', '#1a1d36'],
  white: ['#f4f4f8', '#ffffff'],
  grey: ['#8a8f9a', '#c8ccd4'],
  gray: ['#8a8f9a', '#c8ccd4'],
  silver: ['#a8adb8', '#dde0e6'],
  pink: ['#ff8fc8', '#ffd0e8'],
  purple: ['#7b4fd0', '#c6a8f0'],
  violet: ['#7b4fd0', '#c6a8f0'],
  blue: ['#3f8ee0', '#cfe6f5'],
  teal: ['#1fa0a0', '#9fe0dc'],
  red: ['#d83a3a', '#ff9a8a'],
  orange: ['#ff8a2a', '#ffc98a'],
  yellow: ['#ffd83a', '#fff3a8'],
  gold: ['#e0b030', '#ffe8a0'],
  golden: ['#e0b030', '#ffe8a0'],
  green: ['#3fae5a', '#b8e8a8'],
  brown: ['#7a5030', '#c09a70'],
};

/** The sky of each light, for a kid who named the light but not the sky's color. */
export const LIGHT_SKIES: Record<KidLight, KidColor> = {
  day: { name: 'blue', color: '#3f8ee0', horizon: '#cfe6f5' },
  golden: { name: 'sunset', color: '#5a7ad0', horizon: '#ffcf9a' },
  night: { name: 'night', color: '#0e1440', horizon: '#3a3f80' },
  underwater: { name: 'sea', color: '#0f6a9a', horizon: '#5fd0e0' },
  space: { name: 'space', color: '#05061a', horizon: '#1a1f4a' },
};

const SKY_NOUNS = new Set(['background', 'backgrounds', 'sky', 'skies', 'backdrop']);
const GROUND_NOUNS = new Set(['ground', 'grass', 'floor']);
/** Words that can sit between a color and what it colors ("pink and purple sky"). */
const BETWEEN = new Set(['and', 'color', 'colour', 'colored', 'coloured', 'light', 'bright']);
/** Words that can sit between what is colored and its color ("the sky should be pink"). */
const LINKS = new Set([
  'is',
  'be',
  'to',
  'should',
  'that',
  'which',
  'was',
  'all',
  'just',
  'completely',
  'totally',
  'really',
  'very',
  'super',
  'turn',
  'turns',
  'make',
  'it',
  'the',
  'a',
  'of',
  'color',
  'colour',
  'colored',
  'coloured',
  'in',
]);

/** Phrases for each light, matched as words in a row. */
const LIGHT_PHRASES: [KidLight, string[][]][] = [
  ['night', [['night'], ['nighttime'], ['midnight'], ['starry'], ['moonlit'], ['moonlight']]],
  ['golden', [['sunset'], ['sunrise'], ['dusk'], ['dawn'], ['golden', 'hour']]],
  [
    'underwater',
    [['underwater'], ['under', 'water'], ['under', 'the', 'sea'], ['under', 'the', 'ocean']],
  ],
  ['space', [['space']]],
  ['day', [['daytime'], ['day', 'time'], ['sunny'], ['in', 'the', 'day']]],
];

/** How each light is written in a note, so the note reads back as the same light. */
const LIGHT_WORDS: Record<KidLight, string> = {
  day: 'in the daytime',
  golden: 'at sunset',
  night: 'at night',
  underwater: 'under the sea',
  space: 'in space',
};

const wordList = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);

const colorOf = (name: string): KidColor => {
  const [color, horizon] = COLORS[name]!;
  return { name, color, horizon };
};

/** The color the words around a noun give it ("black background", "the sky is pink"). */
function colorFor(words: string[], at: number): string | undefined {
  // Before it: colors and joining words, back to the first one ("pink and purple sky": pink).
  const before: string[] = [];
  for (let i = at - 1; i >= 0 && (COLORS[words[i]!] || BETWEEN.has(words[i]!)); i--)
    before.unshift(words[i]!);
  const named = before.filter((w) => COLORS[w]);
  // "dark blue" is blue; "dark" alone is dark.
  const color = named.find((w) => w !== 'dark') ?? named[0];
  if (color) return color;
  // After it: linking words, then a color ("the background should be black").
  for (let i = at + 1; i < words.length && i <= at + 4; i++) {
    const word = words[i]!;
    if (COLORS[word]) return word;
    if (!LINKS.has(word)) break;
  }
  return undefined;
}

/**
 * The look the kid asked for in one text. Several mentions: the last one counts ("a pink sky...
 * no, a black sky" is black).
 */
export function kidLook(text: string): KidLook {
  const words = wordList(text);
  const look: KidLook = {};
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    if (SKY_NOUNS.has(word) || GROUND_NOUNS.has(word)) {
      const color = colorFor(words, i);
      if (color && SKY_NOUNS.has(word)) look.sky = colorOf(color);
      else if (color) look.ground = colorOf(color);
    }
    for (const [light, phrases] of LIGHT_PHRASES)
      for (const phrase of phrases)
        if (phrase.every((w, j) => words[i + j] === w)) look.light = light;
  }
  return look;
}

/** The looks of several texts in order: a later text's light or color wins. */
export function kidLookOf(texts: readonly (string | undefined)[]): KidLook {
  const look: KidLook = {};
  for (const text of texts) if (text) Object.assign(look, kidLook(text));
  return look;
}

/** True when the kid asked for nothing about the look. */
export function isEmptyKidLook(look: KidLook): boolean {
  return !look.light && !look.sky && !look.ground;
}

/** The look in words that read back as the same look ("black sky, at night"). */
export function describeKidLook(look: KidLook): string {
  return [
    look.sky && `${look.sky.name} sky`,
    look.ground && `${look.ground.name} ground`,
    look.light && LIGHT_WORDS[look.light],
  ]
    .filter(Boolean)
    .join(', ');
}

/** The note on the plan that keeps the look the kid asked for in chat ("Look: black sky"). */
export const LOOK_NOTE = 'Look:';

/** The texts of a plan the kid's look is read from, in order (later ones win). */
export function lookTextsOf(spec: {
  core?: { goal?: { value: string } | undefined } | undefined;
  flavor?:
    | {
        setting?: { value: string } | undefined;
        artStyle?: { value: string } | undefined;
      }
    | undefined;
  notes?: readonly { value: string }[] | undefined;
}): string[] {
  const notes = spec.notes ?? [];
  // The look note is the kid's latest words on the look: it comes last, so it wins.
  return [
    spec.core?.goal?.value,
    spec.flavor?.setting?.value,
    spec.flavor?.artStyle?.value,
    ...notes.filter((n) => !n.value.startsWith(LOOK_NOTE)).map((n) => n.value),
    ...notes.filter((n) => n.value.startsWith(LOOK_NOTE)).map((n) => n.value),
  ].filter((t): t is string => Boolean(t));
}

/** The look a plan asks for: its place, style, goal and notes. */
export function specKidLook(spec: Parameters<typeof lookTextsOf>[0] | undefined): KidLook {
  return spec ? kidLookOf(lookTextsOf(spec)) : {};
}
