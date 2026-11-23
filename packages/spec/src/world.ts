/**
 * The World description (Stage 4): a kid's world as data, like Tyler's Hometown Pals
 * (`docs/worlds/hometown-pals.md`). One world player runs every world; the Game Director turns a
 * kid's idea into this description (`docs/worlds/world-designer.md`), so no world needs new code.
 *
 * A world is lands (with areas, scenery and pick-ups) joined by portals, a pet that follows you
 * and wild ones to befriend, homes to decorate, activities made from a fixed set of templates, a
 * shop and levels that open things. Things are named in plain words the model library resolves
 * (as the builder does for games); a word it can't resolve is an art gap (`pnpm worlds:check`).
 *
 * Validated like the game design: small limits and strict shapes, no kid-facing free text beyond
 * short names, and no personal information.
 */
import { z } from 'zod';
import { didYouMean, quoteList, validateWith, type ValidationResult } from './errors.js';
import { GAME_MOODS } from './game-manifest.js';

export const WORLD_VERSION = 1;

/**
 * What activities can be: the world player implements each once, and a world fills them with
 * its own things. An idea that fits none is a gap to note (`notPossible`), not new code.
 */
export const ACTIVITY_TEMPLATES = [
  /** Pick up things scattered around a land (Tyler's acorns); they regrow elsewhere. */
  'collect',
  /** Catch things falling from the sky for a short time (Star Chase). */
  'catch',
  /** Find a few hidden things in a land (a treasure hunt). */
  'find',
  /** Run through rings or to a spot before the time is up. */
  'race',
  /** Meet wild animals and make friends with them. */
  'befriend',
  /** Feed and play with your pet. */
  'pet-care',
  /** Put things in your home. */
  'decorate',
] as const;
export type ActivityTemplate = (typeof ACTIVITY_TEMPLATES)[number];

/** What's overhead in a land: clouds, a sunset, stars, the sea's surface far above... */
export const WORLD_SKIES = [
  'day',
  'sunset',
  'night',
  'space',
  'underwater',
  'candy',
  'snow',
] as const;
export type WorldSky = (typeof WORLD_SKIES)[number];

/**
 * How a world is drawn, chosen by its picture: stylized (smooth and rounded, like Tyler's game),
 * toy (blocky, like Kenney's kits) or realistic. One look per world.
 */
export const WORLD_LOOKS = ['stylized', 'toy', 'realistic'] as const;
export type WorldLook = (typeof WORLD_LOOKS)[number];

/** What a shop can sell. */
export const SHOP_GOODS = ['furniture', 'clothes', 'homes', 'rooms', 'pets'] as const;

export const MAX_LEVEL = 50;

const ID_MAX = 40;
const NAME_MAX = 40;
const TEXT_MAX = 300;

const id = () =>
  z
    .string()
    .trim()
    .max(ID_MAX)
    .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, 'use kebab-case words like "coral-cottage"');
/** A short name kids see ("Starfall Glade", "Shells"). */
const name = () => z.string().trim().min(1).max(NAME_MAX);
const text = () => z.string().trim().min(1).max(TEXT_MAX);
/** A thing in plain words the model library can resolve: "pine tree", "golden shell". */
const thing = () =>
  z
    .string()
    .trim()
    .min(1)
    .max(ID_MAX)
    .regex(/^[a-z][a-z0-9 -]*$/, 'name things in lowercase words, like "pine tree"');
const things = (min: number, max: number) => z.array(thing()).min(min).max(max);
const level = () => z.number().int().min(1).max(MAX_LEVEL);

const AreaSchema = z.strictObject({
  id: id(),
  name: name(),
  /** The landmarks and things that make this spot (a fountain and benches; a pond with lilies). */
  things: things(1, 8),
});

const LandSchema = z.strictObject({
  id: id(),
  name: name(),
  /** What you walk on: "grass", "sand", "snow", "metal floor", "cloud". */
  ground: thing(),
  /** The land's own light (the world's mood if left out). */
  mood: z.enum(GAME_MOODS).optional(),
  /** What's overhead (from the ground and mood if left out: snow is snowy, space is space). */
  sky: z.enum(WORLD_SKIES).optional(),
  /** 1 for the land you start in; higher lands open with levels. */
  opensAtLevel: level(),
  areas: z.array(AreaSchema).min(1).max(8),
  /** Scattered all over the land (trees, rocks, flowers, coral). */
  scenery: things(1, 10),
  /** Far away around the edge (mountains, big waves, planets). */
  edge: things(0, 4).default([]),
  /** How many pick-ups float around at once (Tyler's town has about ten). */
  pickups: z.number().int().min(0).max(40),
});

const PortalSchema = z.strictObject({
  from: id(),
  to: id(),
  /** What it looks like ("glowing ring", "magic door", "rocket pad"). */
  looks: thing(),
});

const SpeciesSchema = z.strictObject({
  id: id(),
  name: name(),
  /** The animal in words the library resolves ("fox", "baby penguin"). */
  thing: thing(),
  /** The land wild ones live in; left out for starter pets everyone has. */
  land: id().optional(),
  /** Rare ones turn up less often and can't be bought. */
  rare: z.boolean().default(false),
  /** Premium price to have one at once (left out: only found). */
  price: z.number().int().min(1).max(500).optional(),
});

const RoomSchema = z.strictObject({
  name: name(),
  /** Coins to add it (left out: comes with the home). */
  price: z.number().int().min(1).max(10_000).optional(),
  opensAtLevel: level().optional(),
});

const HomeSchema = z.strictObject({
  id: id(),
  name: name(),
  /** What it looks like from outside and around it ("tree house", "rope ladder", "lanterns"). */
  looks: things(1, 5),
  rooms: z.array(RoomSchema).min(1).max(5),
  /** How many things fit inside before a room must be added. */
  capacity: z.number().int().min(5).max(200),
  /** Coins (left out: the free starter home). */
  price: z.number().int().min(1).max(20_000).optional(),
  opensAtLevel: level().optional(),
});

const FurnitureSchema = z.strictObject({
  /** "beds", "seats", "tables", "lights", "plants", "fun". */
  category: id(),
  things: things(1, 12),
});

const ActivitySchema = z.strictObject({
  id: id(),
  name: name(),
  template: z.enum(ACTIVITY_TEMPLATES),
  /** The land it happens in (decorate happens at home, pet care anywhere: leave out). */
  land: id().optional(),
  /** What it's played with: what falls, what's hidden, what the rings are. */
  things: things(0, 4).default([]),
  /** Length of a round, for timed templates (catch, race, find). */
  seconds: z.number().int().min(15).max(180).optional(),
});

/** What a level opens: `land:<id>`, `home:<id>`, `pet:<id>`, `activity:<id>`. */
const UnlockSchema = z.strictObject({
  level: level(),
  opens: z.string().regex(/^(land|home|pet|activity):[a-z][a-z0-9-]*$/, 'like "land:sky-garden"'),
});

export const WorldSchema = z.strictObject({
  version: z.literal(WORLD_VERSION),
  id: id(),
  title: name(),
  /** The world in a sentence, for the builder (not shown to kids). */
  pitch: text(),
  mood: z.enum(GAME_MOODS),
  /** How it's drawn (stylized when left out). */
  look: z.enum(WORLD_LOOKS).optional(),
  /** Who the kid plays ("kid", "mermaid", "robot"); clothes and colors come from the creator. */
  player: thing(),
  coins: z.strictObject({
    /** The money's name ("Acorns", "Shells", "Star bits"). */
    name: name(),
    /** The pick-up that is the money. */
    thing: thing(),
    /** A rare pick-up worth five times as much. */
    golden: thing().optional(),
  }),
  lands: z.array(LandSchema).min(1).max(4),
  portals: z.array(PortalSchema).max(6).default([]),
  pets: z.strictObject({
    /** Kinds everyone has from the start (the kid picks one). */
    starters: z.array(id()).min(1).max(4),
    species: z.array(SpeciesSchema).min(1).max(20),
  }),
  homes: z.strictObject({
    starter: id(),
    kinds: z.array(HomeSchema).min(1).max(5),
    furniture: z.array(FurnitureSchema).min(1).max(8),
  }),
  activities: z.array(ActivitySchema).min(1).max(8),
  shop: z.strictObject({
    /** Lands with a shop. */
    lands: z.array(id()).min(1).max(4),
    sells: z.array(z.enum(SHOP_GOODS)).min(1),
  }),
  levels: z.array(UnlockSchema).max(30).default([]),
  /** Parts of the kid's idea the world can't do yet, said plainly. */
  notPossible: z.array(text()).max(6).default([]),
});

export type World = z.infer<typeof WorldSchema>;
export type WorldLand = World['lands'][number];

/** A land's sky: its own, else from its ground and mood. */
export function skyOf(land: WorldLand, world: Pick<World, 'mood'>): WorldSky {
  if (land.sky) return land.sky;
  const mood = land.mood ?? world.mood;
  if (mood === 'space') return 'space';
  if (/snow|ice/.test(land.ground)) return 'snow';
  if (/pink|candy|sugar/.test(land.ground)) return 'candy';
  if (/sea|water|reef/.test(land.ground)) return 'underwater';
  if (mood === 'spooky') return 'night';
  if (mood === 'cozy') return 'sunset';
  return 'day';
}

/** Problems the schema can't see: names that point nowhere, lands you can't reach. */
export function worldProblems(world: World): string[] {
  const problems: string[] = [];
  const lands = world.lands.map((l) => l.id);
  const species = world.pets.species.map((s) => s.id);
  const homes = world.homes.kinds.map((h) => h.id);
  const activities = world.activities.map((a) => a.id);
  const known = (kind: string, value: string, list: string[], path: string) => {
    if (list.includes(value)) return true;
    const guess = didYouMean(value, list);
    problems.push(
      `${path}: Unknown ${kind} "${value}". ${guess ? `Did you mean "${guess}"? ` : ''}Known: ${quoteList(list)}.`,
    );
    return false;
  };
  const dupes = (kind: string, list: string[]) => {
    for (const [i, v] of list.entries())
      if (list.indexOf(v) !== i) problems.push(`${kind}: "${v}" is used twice.`);
  };
  dupes('lands', lands);
  dupes('pets.species', species);
  dupes('homes.kinds', homes);
  dupes('activities', activities);

  if (world.lands[0]?.opensAtLevel !== 1)
    problems.push('lands.0.opensAtLevel: The first land is where everyone starts: use 1.');
  world.portals.forEach((p, i) => {
    known('land', p.from, lands, `portals.${i}.from`);
    known('land', p.to, lands, `portals.${i}.to`);
  });
  // Every land can be walked to from the first through portals (either way).
  const reached = new Set([world.lands[0]?.id]);
  for (let changed = true; changed;) {
    changed = false;
    for (const p of world.portals)
      for (const [a, b] of [
        [p.from, p.to],
        [p.to, p.from],
      ] as const)
        if (reached.has(a) && !reached.has(b)) {
          reached.add(b);
          changed = true;
        }
  }
  world.lands.forEach((l, i) => {
    if (!reached.has(l.id))
      problems.push(`lands.${i}: No portal leads to "${l.id}". Add one from a land you can reach.`);
  });

  world.pets.starters.forEach((s, i) => {
    if (!known('pet', s, species, `pets.starters.${i}`)) return;
    if (world.pets.species.find((x) => x.id === s)?.land)
      problems.push(`pets.starters.${i}: "${s}" lives in the wild; starters have no land.`);
  });
  world.pets.species.forEach((s, i) => {
    if (s.land) known('land', s.land, lands, `pets.species.${i}.land`);
    else if (!world.pets.starters.includes(s.id))
      problems.push(`pets.species.${i}: "${s.id}" has no land and isn't a starter.`);
    if (s.rare && s.price !== undefined)
      problems.push(`pets.species.${i}: Rare pets are only found; leave out the price.`);
  });

  const starter = world.homes.kinds.find((h) => h.id === world.homes.starter);
  if (known('home', world.homes.starter, homes, 'homes.starter') && starter) {
    if (starter.price !== undefined || (starter.opensAtLevel ?? 1) > 1)
      problems.push('homes.starter: The starter home is free from level 1.');
  }
  world.homes.kinds.forEach((h, i) => {
    if (h.id !== world.homes.starter && h.price === undefined)
      problems.push(`homes.kinds.${i}: "${h.id}" needs a price (only the starter home is free).`);
  });

  world.activities.forEach((a, i) => {
    if (a.land) known('land', a.land, lands, `activities.${i}.land`);
    const timed = a.template === 'catch' || a.template === 'race' || a.template === 'find';
    if (timed && a.seconds === undefined)
      problems.push(`activities.${i}.seconds: A ${a.template} round needs a length.`);
    if (['catch', 'find', 'race', 'collect'].includes(a.template) && a.things.length === 0)
      problems.push(
        `activities.${i}.things: Say what is ${a.template === 'race' ? 'raced through' : 'picked up'}.`,
      );
  });
  world.shop.lands.forEach((l, i) => known('land', l, lands, `shop.lands.${i}`));

  world.levels.forEach((u, i) => {
    const [kind, ref] = u.opens.split(':') as [string, string];
    const list = { land: lands, home: homes, pet: species, activity: activities }[kind] ?? [];
    known(kind, ref, list, `levels.${i}.opens`);
    if (kind === 'land') {
      const land = world.lands.find((l) => l.id === ref);
      if (land && land.opensAtLevel !== u.level)
        problems.push(
          `levels.${i}: "${ref}" opens at level ${land.opensAtLevel} in lands, not ${u.level}.`,
        );
    }
  });
  // Every land past the first is opened by some level.
  world.lands.slice(1).forEach((l) => {
    if (!world.levels.some((u) => u.opens === `land:${l.id}`))
      problems.push(
        `levels: Nothing opens "${l.id}"; add { "level": ${l.opensAtLevel}, "opens": "land:${l.id}" }.`,
      );
  });
  return problems;
}

export function validateWorld(input: unknown): ValidationResult<World> {
  const result = validateWith(WorldSchema, input);
  if (!result.ok) return result;
  const problems = worldProblems(result.value);
  return problems.length ? { ok: false, errors: problems } : result;
}

/** Every thing a world names, with where (for resolving them against the model library). */
export function worldThings(world: World): { thing: string; where: string }[] {
  const out: { thing: string; where: string }[] = [];
  const add = (where: string, list: readonly string[]) =>
    list.forEach((t) => out.push({ thing: t, where }));
  add('player', [world.player]);
  add('coins', [world.coins.thing, ...(world.coins.golden ? [world.coins.golden] : [])]);
  for (const l of world.lands) {
    add(`${l.id} ground`, [l.ground]);
    add(`${l.id} scenery`, l.scenery);
    add(`${l.id} edge`, l.edge);
    for (const a of l.areas) add(`${l.id}/${a.id}`, a.things);
  }
  add(
    'portals',
    world.portals.map((p) => p.looks),
  );
  add(
    'pets',
    world.pets.species.map((s) => s.thing),
  );
  for (const h of world.homes.kinds) add(`home ${h.id}`, h.looks);
  for (const f of world.homes.furniture) add(`furniture ${f.category}`, f.things);
  for (const a of world.activities) add(`activity ${a.id}`, a.things);
  return out;
}
