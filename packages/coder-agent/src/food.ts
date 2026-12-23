/**
 * How a piece that is food is asked for, so its drawing looks like food (ROADMAP D5). A "ketchup
 * puddle" was drawn as a plain red splat (the made benchmarks of 2026-12-21 and 22): nothing in it
 * said ketchup, and the piece check rightly refuses a red puddle. Sauces and drinks are drawn with
 * what they come in; other food is asked to look like itself. The check's rules are unchanged.
 */
import { wordsOf } from './models.js';

const BOTTLE = 'a tipped-over squeeze bottle';
const JAR = 'an open glass jar lying on its side';
const CUP = 'a tipped-over cup with a straw';
const BOWL = 'a round bowl with a spoon in it';
/** Runny food (as `wordsOf` gives it), and what it comes in. */
const RUNNY = new Map<string, string>([
  ...['ketchup', 'catsup', 'mustard', 'mayo', 'mayonnaise', 'sauce', 'dressing', 'syrup'].map(
    (w) => [w, BOTTLE] as const,
  ),
  ...['jam', 'jelly', 'marmalade', 'honey', 'salsa'].map((w) => [w, JAR] as const),
  ...['juice', 'milk', 'milkshake', 'smoothie', 'lemonade', 'soda', 'slushie', 'cocoa'].map(
    (w) => [w, CUP] as const,
  ),
  ...['soup', 'gravy', 'custard', 'pudding', 'yogurt', 'porridge', 'stew', 'chili'].map(
    (w) => [w, BOWL] as const,
  ),
]);

/** Words for runny food on the ground ("ketchup puddle", "spilled milk" is just "milk"). */
const SPILLS = new Set(
  'puddle pool pond lake river spill splat splatter splash splotch smear stain drip drop glob dollop trail mess'.split(
    ' ',
  ),
);

const FOODS = new Set(
  'toast bread bun bagel muffin pancake waffle croissant pretzel crouton cracker cookie biscuit cake cupcake pie donut doughnut brownie candy lollipop chocolate marshmallow popcorn chip fry pizza burger hamburger hotdog sandwich taco burrito sushi noodle spaghetti pasta meatball sausage bacon ham egg omelette cheese butter apple banana orange lemon lime grape cherry strawberry blueberry raspberry pear peach plum mango pineapple watermelon melon coconut tomato carrot potato broccoli pea corn onion pepper pickle cucumber lettuce cabbage pumpkin mushroom radish turnip'.split(
    ' ',
  ),
);
/** Words for a bit of a food, after its name ("butter pat", "cheese wheel"). */
const BITS = new Set(
  'pat slice piece bit chunk crumb cube wheel stick bar ball peel wedge'.split(' '),
);

/** "berries" and "tomatoes" as the lists have them. */
const plain = (word: string) => [word, word.replace(/ie$/, 'y'), word.replace(/oe$/, 'o')];

/**
 * What to add to the drawing prompt of a piece that is food; empty for anything else. Only the
 * thing itself counts, the name's last word (before any "of"): a "honey bee" and a "jam monster"
 * aren't food. A bare spill ("red puddle") is looked up in its description.
 */
export function foodHint(piece: { name: string; description: string }): string {
  const words = wordsOf(piece.name);
  const of = words.indexOf('of');
  const thing = (of > 0 ? words.slice(0, of) : words).at(-1) ?? '';
  const spilled = SPILLS.has(thing);
  const runny = (list: readonly string[]) => list.find((w) => RUNNY.has(w));
  const wet = spilled
    ? (runny(words) ?? runny(wordsOf(piece.description)))
    : of < 0 && RUNNY.has(thing)
      ? thing
      : undefined;
  if (wet) {
    const holder = RUNNY.get(wet)!;
    const thick = holder === BOTTLE || holder === JAR;
    const how = thick
      ? `a thick, glossy, rounded dollop of ${wet} with a swirled peak coming out of it`
      : `the ${wet} thick and glossy, spilling over its rim in one rounded wave`;
    return `It is food, and anyone must see at a glance that it is ${wet}: show ${holder} with nothing written on it, and ${how}, together as one object. Never a plain puddle, splat, smear or drips on their own.`;
  }
  const list = of > 0 ? words.slice(of + 1) : words;
  const last = list.at(-1) ?? '';
  const food = [of > 0 || !BITS.has(last) ? last : (list.at(-2) ?? '')]
    .flatMap(plain)
    .find((w) => FOODS.has(w));
  const isFood = food && (of < 0 || BITS.has(thing));
  return isFood
    ? `It is food, and anyone must see at a glance that it is ${food}: its real shape, colors, texture and toppings or crumbs, kept simple and clear.`
    : '';
}
