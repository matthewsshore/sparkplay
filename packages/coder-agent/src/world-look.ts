/**
 * A world's look from the picture the kid picked (PLANNING.md, 2026-11-24): each job goes to the
 * tool made for it.
 *
 * - **Read** (`readWorldLook`): a model that sees pictures (Claude in the app) turns the picture
 *   and the kid's words into a short look: the sky, the ground, the mood, up to 3 key things and
 *   what to collect.
 * - **Colors** (`pictureColors`): plain code reads the palette from the picture's pixels.
 * - **Draw** (`drawWorldArt`): an image model draws, from the picture, a far backdrop with no
 *   characters and a ground texture that tiles, in the same style.
 * - **Make** (`makeWorldThings`): each key thing is drawn alone from the picture, then made into
 *   a 3D model (`makeCharacter` without a rig). The model library comes first: a thing it already
 *   has, or one an earlier world made (`WorldLibrary`), is reused, so later worlds cost less.
 *
 * The builder then puts the art in through the standard asset slots (`withWorldLook`).
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { ModelClient, openaiImage } from '@sparkplay/model';
import {
  HOUSE_STYLE,
  type GameManifest,
  type Look,
  type LookLight,
  LOOK_LIGHTS,
  lookTextsOf,
  specKidLook,
} from '@sparkplay/spec';
import { foodHint } from './food.js';
import { repoRoot } from './manual.js';
import { loadLibrary, wordsOf, type MadeModel, type ModelLibrary } from './models.js';
import {
  beforeDeadline,
  drawUntilChecked,
  fromWorldLibrary,
  inLook,
  libraryFile,
  makePiecesInTime,
  PATH_DEADLINE_MS,
  readLibraryIndex,
  type PathMakers,
  type PathOutcome,
  type PieceRole,
  type WorldLibrary,
} from './made-path.js';
import { walksAround } from './themes.js';
import { OPEN_HILLS, withLayout, type WorldPlan } from './world-layout.js';
import { cutSheet, SHEET_SIZE, sheetPrompt } from './thing-sheet.js';
import type { SceneryThing } from './ground-layout.js';

/** How many of a world's things are read and made by default (Matt, 2026-11-24). */
export const MAX_WORLD_THINGS = 3;

/**
 * How many kinds of thing a world gets with each 3D maker: a world has 25-50 kinds (Matt,
 * 2026-11-24), affordable with Ludo (4 credits and one $0.04 picture each); Tripo (20 credits)
 * keeps the few most noticed.
 */
export const WORLD_KINDS = { ludo: 30, tripo: MAX_WORLD_THINGS } as const;

/**
 * How many kinds of thing a world's picture is read for, for an expansive world: the first few
 * are made (`MAX_WORLD_THINGS`), and the rest scatter over the ground around the land wherever
 * the model packs or earlier worlds have them.
 */
export const EXPANSE_KINDS = 12;

/** At most this many kinds are read from a picture. */
export const MAX_READ_KINDS = 40;

export interface WorldThing {
  /** A short name ("lollipop tree"): what the builder and its library know it by. */
  name: string;
  /** How it looks in the picture ("a tall swirly pink and white lollipop on a stick"). */
  description: string;
  /** How big it is next to the hero: a flower is small, a tree medium, a house large. */
  size?: ThingSize;
}

export const THING_SIZES = ['small', 'medium', 'large'] as const;

/**
 * Each made thing's triangle budget by its size, and the game's pieces': a land with dozens of
 * things stays quick to draw (at 6,000 each the desert world drew at 2 fps in QA, 2026-11-25).
 */
export const THING_TRIANGLES = { small: 1000, medium: 2500, large: 5000, piece: 3000 } as const;
export type ThingSize = (typeof THING_SIZES)[number];

export interface WorldLook {
  sky: string;
  ground: string;
  mood: string;
  /** The kind of light in the picture (its recipe in the SDK's look). */
  light: LookLight;
  /** Things in the picture that give off light (lamps, windows, crystals). */
  glowing: string[];
  things: WorldThing[];
  /** What to collect in this world ("candy"). */
  collect: string;
}

export interface WorldColors {
  sky: string;
  ground: string;
  /** The most colorful colors in the picture, most common first. */
  accents: string[];
}

const readLookPrompt = (
  kinds: number,
) => `You look at a picture of a world a child (aged 5-12) made for their game, and describe it for the game's builder. Answer only with JSON:
{"sky": "...", "ground": "...", "mood": "...", "light": "...", "glowing": ["..."], "collect": "...", "things": [{"name": "...", "description": "...", "size": "..."}]}
- sky and ground: a few plain words each ("bright blue sky with puffy clouds", "pink candy path").
- mood: one or two words ("sweet and bright").
- light: the kind of light in the picture, exactly one of: day, golden (sunrise or sunset), night, underwater, space, indoor.
- glowing: up to 4 things in the picture that give off light (lamps, lanterns, windows at night, crystals, mushrooms that glow), 1-2 words each; [] if none.
- collect: one small thing from this world a player could collect, as a singular noun ("candy", "shell").
- things: up to ${kinds} different kinds of standalone object that could stand in a game level (trees, plants, rocks, houses, towers, fences, lamps, flowers, signs...), most noticeable first; kinds that fit this world but aren't in view are fine once those in the picture are listed: not characters, not the ground, paths, rivers, water or sky. Each has a short name of 1-3 words ("lollipop tree"), a one-sentence description of how it looks in the picture, and its size next to a child: "small" (up to knee height: flowers, pebbles, mushrooms), "medium" (around a child's height to twice it: bushes, trees, lamps, fences) or "large" (much bigger: houses, towers, bridges, big rocks).
Only things a children's game can have: nothing scary, no real people, no famous characters or brands, no text.`;

function json<T>(text: string): T | undefined {
  const match = /\{[\s\S]*\}/.exec(text);
  try {
    return match ? (JSON.parse(match[0]) as T) : undefined;
  } catch {
    return undefined;
  }
}

const clean = (text: unknown, max: number) =>
  typeof text === 'string'
    ? text
        .replace(/[^\w ,.'-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max)
    : '';

/** The look of the world in the picture (falls back to the kid's words when the reading fails). */
export async function readWorldLook(
  model: ModelClient,
  picture: Buffer,
  words: string,
  options: { kinds?: number } = {},
): Promise<WorldLook> {
  const kinds = Math.min(MAX_READ_KINDS, Math.max(1, options.kinds ?? MAX_WORLD_THINGS));
  const response = await model.generate({
    system: readLookPrompt(kinds),
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', mediaType: 'image/png', data: picture.toString('base64') },
          { type: 'text', text: `The child said: "${words}". Describe the world in the picture.` },
        ],
      },
    ],
    maxTokens: 800 + kinds * 60,
    effort: 'low',
  });
  const answer = json<Partial<WorldLook>>(response.text) ?? {};
  const things = (Array.isArray(answer.things) ? answer.things : [])
    .map((t) => ({
      name: clean(t?.name, 30).toLowerCase(),
      description: clean(t?.description, 200),
      ...((THING_SIZES as readonly string[]).includes(String(t?.size)) && {
        size: t.size as ThingSize,
      }),
    }))
    .filter((t, i, all) => t.name && t.description && all.findIndex((o) => o.name === t.name) === i)
    .slice(0, kinds);
  return {
    sky: clean(answer.sky, 80) || 'a bright sky',
    ground: clean(answer.ground, 80) || clean(words, 80),
    mood: clean(answer.mood, 30) || 'bright',
    light: (LOOK_LIGHTS as readonly string[]).includes(String(answer.light))
      ? (answer.light as LookLight)
      : 'day',
    glowing: (Array.isArray(answer.glowing) ? answer.glowing : [])
      .map((g) => clean(g, 24).toLowerCase())
      .filter(Boolean)
      .slice(0, 4),
    collect: clean(answer.collect, 20).toLowerCase() || 'star',
    things,
  };
}

const hex = ([r, g, b]: number[]) =>
  `#${[r, g, b].map((v) => Math.round(v!).toString(16).padStart(2, '0')).join('')}`;

/** The picture's palette from its pixels: the top is the sky, the bottom the ground. */
export async function pictureColors(picture: Buffer): Promise<WorldColors> {
  const sharp = (await import('sharp')).default;
  const size = 24;
  const { data } = await sharp(picture)
    .resize(size, size, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return colorsOf(data, size);
}

/** The palette of a `size` x `size` RGB picture (raw bytes). */
export function colorsOf(data: Uint8Array, size: number): WorldColors {
  const pixel = (x: number, y: number) => {
    const i = (y * size + x) * 3;
    return [data[i]!, data[i + 1]!, data[i + 2]!];
  };
  const average = (rows: number[]) => {
    const sum = [0, 0, 0];
    let n = 0;
    for (const y of rows)
      for (let x = 0; x < size; x++) {
        const p = pixel(x, y);
        sum[0]! += p[0]!;
        sum[1]! += p[1]!;
        sum[2]! += p[2]!;
        n++;
      }
    return sum.map((v) => v / n);
  };
  const band = Math.max(1, Math.round(size / 5));
  const sky = average(Array.from({ length: band }, (_, i) => i));
  const ground = average(Array.from({ length: band }, (_, i) => size - 1 - i));
  // Accents: colorful pixels grouped into coarse buckets, most common first.
  const buckets = new Map<string, { count: number; sum: number[] }>();
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel(x, y) as [number, number, number];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max - min < 60 || max < 80) continue;
      const key = [r, g, b].map((v) => Math.floor(v / 64)).join('');
      const bucket = buckets.get(key) ?? { count: 0, sum: [0, 0, 0] };
      bucket.count++;
      bucket.sum = bucket.sum.map((v, i) => v + [r, g, b][i]!);
      buckets.set(key, bucket);
    }
  const accents = [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
    .map((b) => hex(b.sum.map((v) => v / b.count)));
  return { sky: hex(sky), ground: hex(ground), accents };
}

/** What the far backdrop is drawn as, from the picture. */
export const BACKDROP_PROMPT =
  'The same world in the same art style, as a wide background painting for a 3D game: only the sky and the distant scenery, no characters, no creatures, nothing in the foreground, no path, an empty lower edge, no text.';
/**
 * What the sky around a walk-around game is drawn as, from the picture: a wide panorama of the
 * sky and the far distance only (the game's own land is in front of it), its left and right
 * edges matching so it wraps all the way round.
 */
export const SKY_PROMPT =
  'The sky of this same world as a wide 360 degree panorama for a 3D game, in the same art style and colors (for a world under water, the water above and around instead of a sky). Only what this picture shows in its own sky and far distance: its clouds, its weather and light, and the far-away scenery on its horizon, small and far off; add nothing the picture does not have. The lower third is soft haze in the colors of the picture where the land meets the distance, or a soft sea of clouds if the land in the picture floats in the sky. Nothing close up: no ground, no path, no buildings or trees in front, no characters, no text. The left and right edges match so it wraps around seamlessly.';
/** What the ground texture is drawn as, from the picture. */
export const GROUND_PROMPT =
  'A seamless tileable texture of the ground material in this picture, seen straight from above, flat even lighting, no objects, no characters, no shadows, no text, the pattern repeats perfectly at the edges.';

/** What one of the world's things is drawn as, from the picture, before it becomes a model. */
export function thingPrompt(thing: WorldThing, style: string = HOUSE_STYLE): string {
  return `Only the ${thing.name} from this picture (${thing.description}), alone, in the same art style, the whole object in view, standing upright, plain light grey background, no characters, no ground, no text. ${style}`;
}

/**
 * A piece of the game (a danger, the thing to collect, a friend) drawn for this world: the kid
 * named it, the picture may not show it, so it's drawn to belong there, in the picture's style.
 * Food is asked to look like the food it is (`foodHint`).
 */
export function piecePrompt(
  piece: WorldThing,
  withPicture = true,
  style: string = HOUSE_STYLE,
  /** For a flat (2D) game: drawn flat, whatever words the kid used for the look. */
  flat = false,
): string {
  const fit = withPicture
    ? 'made for the world in this picture: in exactly the same art style, colors and materials'
    : "for a children's game";
  const food = foodHint(piece);
  return `${flat ? 'A flat 2D drawing of a' : 'A'} ${piece.name} (${piece.description}) ${fit}, alone, the whole of it in view, facing forward, plain light grey background, no ground, no other characters, no text. ${food ? `${food} ` : ''}${style}`;
}

/** Added to a prompt when the last drawing wasn't in the game's look. */
export const IN_LOOK_AGAIN =
  ' The last drawing was in the wrong style: this art style matters most, so every shape, material and color must follow it, even where the picture or the thing itself suggests another.';

/** The game's pieces most kids' plans name at most (dangers, things to collect, friends). */
export const MAX_PIECES = 8;

type Draw = typeof openaiImage;

export interface WorldArt {
  backdrop: string;
  ground: string;
  /** The world's look for the game: its kind of light, colors and glowing things. */
  look?: LookFromPicture;
  /** The sky all around a walk-around game (a wide panorama); the backdrop where it's missing. */
  sky?: string;
  /**
   * The picture the look was drawn from (the kid's picked picture, or a ready world's): kept
   * beside the game, not shipped in it, for the picture-match judge (`picture-match.ts`).
   */
  picture?: string;
  /**
   * A model of the world's land (a diorama drawn from the picture, made with Ludo): 3D
   * walk-around games are played on it (`ground-layout.ts`).
   */
  land?: string;
  /**
   * The world's own kinds of thing, made in the picture's style: spread over the land as
   * decorations (`withGround`), each drawn by its made model at its size.
   */
  scenery?: SceneryThing[];
}

/**
 * The world drawn as one diorama: a single piece of land on a plain background, the shape a
 * 3D model maker reads as one object (TASKS 12; benchmark/results/diorama-spike-2026-11-24),
 * wide and joined by gentle slopes so the hero can walk most of it
 * (benchmark/results/walkable-land-2026-11-24: 58% walkable against 26-41%).
 */
export const DIORAMA_TEXT =
  "The same world as in this picture, made into one wide diorama: a single broad piece of land, wider than it is deep, seen from above at a three-quarter angle, the whole piece in view with its edges showing, on a plain white background. Keep the picture's style, colors and its landmarks exactly where they belong (its waterfalls, bridges, winding paths, water, houses and special things). Most of the top is open ground to walk around on; where the land has higher levels, gentle ramps, stairs or sloping paths join them so a small character could walk everywhere; only the outer edge drops away. No characters, no people, no animals, no text. ";

/** The diorama prompt in a game's art style (the house style unless the kid picked one). */
export function dioramaPrompt(style: string = HOUSE_STYLE): string {
  return DIORAMA_TEXT + style;
}
export const DIORAMA_PROMPT = dioramaPrompt();

/** The land as the picture check knows it. */
const LAND_IDEA = {
  name: 'land',
  description: 'the land the game is played on',
  role: 'scenery',
} as const;

/** How detailed a land model is kept for games (it is the whole world, so more than a thing). */
export const LAND_TRIANGLES = 60_000;
export const LAND_TEXTURE = 2048;

/**
 * The world's land as a 3D model: the picture drawn as a diorama, then made into a model
 * (`makeModel`, Ludo in the app; shrink it with `shrinkLand`). With a `check`, a diorama that
 * isn't safe or isn't in the game's look is drawn again and never made. Returns the model's file.
 */
export async function makeLand(options: {
  picture: Buffer;
  outDir: string;
  draw: typeof openaiImage;
  makeModel: (input: { picture: Buffer; id: string; outDir: string }) => Promise<string>;
  /** The game's art style (`pieceStyle`); the house style by default. */
  style?: string;
  /** The check on the drawn diorama: safe, and in the game's look. */
  check?: PathMakers['check'];
}): Promise<string> {
  mkdirSync(options.outDir, { recursive: true });
  const checked = await drawUntilChecked(
    async (offLook) => {
      const drawn = await options.draw(
        dioramaPrompt(options.style) + (offLook ? IN_LOOK_AGAIN : ''),
        { from: [{ data: options.picture.toString('base64'), mimeType: 'image/png' }] },
      );
      return Buffer.from(drawn.data, 'base64');
    },
    (picture) => options.check?.(picture, LAND_IDEA) ?? Promise.resolve({ ok: true, reason: '' }),
  );
  if (!('picture' in checked)) {
    if (checked.reason instanceof Error) throw checked.reason;
    throw new Error(
      `the land's picture failed its check (${checked.step}): ${String(checked.reason)}`,
    );
  }
  const diorama = checked.picture;
  writeFileSync(join(options.outDir, 'land.png'), diorama);
  return options.makeModel({ picture: diorama, id: 'land', outDir: options.outDir });
}

/** Shrinks a downloaded land model for games (a `combine` for `makeCharacter`). */
export async function shrinkLand(files: { model: string }, out: string): Promise<void> {
  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const { shrink } = await import('./shrink.js');
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(files.model);
  await shrink(doc, { triangles: LAND_TRIANGLES, texture: LAND_TEXTURE });
  await io.write(out, doc);
}

/** Draws the backdrop and the ground texture from the picture (JPEG files in `outDir`). */
export async function drawWorldArt(options: {
  picture: Buffer;
  outDir: string;
  draw: Draw;
  /** What the ground is ("fresh snow", "green frosting grass"): the picture alone can mislead. */
  ground?: string;
}): Promise<WorldArt> {
  mkdirSync(options.outDir, { recursive: true });
  const from = [{ data: options.picture.toString('base64'), mimeType: 'image/png' }];
  const [backdrop, ground, sky] = await Promise.all([
    options.draw(BACKDROP_PROMPT, { from }),
    options.draw(
      options.ground ? `${GROUND_PROMPT} The ground is ${options.ground}.` : GROUND_PROMPT,
      {
        from,
      },
    ),
    options.draw(SKY_PROMPT, { from, size: '1536x1024' }),
  ]);
  // Shrunk to JPEGs a game can load quickly: the backdrop 1024 px wide, the ground 512 px.
  const sharp = (await import('sharp')).default;
  const files = {
    backdrop: join(options.outDir, 'backdrop.jpg'),
    ground: join(options.outDir, 'ground.jpg'),
    sky: join(options.outDir, 'sky.jpg'),
  };
  // The sky 1536 px wide (it goes all the way round).
  await sharp(Buffer.from(sky.data, 'base64')).resize(1536).jpeg({ quality: 82 }).toFile(files.sky);
  await sharp(Buffer.from(backdrop.data, 'base64'))
    .resize(1024)
    .jpeg({ quality: 82 })
    .toFile(files.backdrop);
  await sharp(Buffer.from(ground.data, 'base64'))
    .resize(512, 512)
    .jpeg({ quality: 82 })
    .toFile(files.ground);
  return files;
}

/**
 * Every model in the shared library (things earlier worlds and games made) as made models for a
 * build, so a game gets one wherever a slot names it (a chocolate river made for one candy world
 * is there for the next), not only the few the world's picture was read for. One that moves (a
 * kid's made hero, a pet, a danger that walks) can also be a character: a pet or the player.
 * Only those made in the game's look (`lookId`): a clay shark never swims in a game of blocks.
 * A flat game's pictures come as `sprite`s, which only flat games draw.
 */
export function worldLibraryModels(library: WorldLibrary, look?: string): MadeModel[] {
  return readLibraryIndex(library)
    .filter((e) => inLook(e, look))
    .map((e) => ({ ...e, file: libraryFile(library, e) }))
    .filter((e) => existsSync(e.file))
    .map((e) => ({
      id: `library-${e.id}`,
      file: e.file,
      kinds: e.rigged || e.motion || e.sprite ? ['hero', ...THING_KINDS] : [...THING_KINDS],
      words: e.words,
      whole: true,
      ...(e.motion && { motion: e.motion }),
      ...(e.sprite && { sprite: true }),
    }));
}

/** What a world's thing can be in a game: scenery, a danger, or something to collect. */
export const THING_KINDS = ['terrain', 'hazard', 'enemy', 'collectible'] as const;

/**
 * True when the model packs already have the whole thing: one model answers to every word of its
 * name ("gold coin" is the gold coin). A "lollipop tree" is not a tree: the packs' green tree would
 * be the wrong thing, so it gets made.
 */
export function packsHave(library: ModelLibrary, thing: WorldThing): boolean {
  const words = wordsOf(thing.name);
  return (
    words.length > 0 &&
    library.packs.some((p) => p.catalog.models.some((m) => words.every((w) => m.words.includes(w))))
  );
}

/**
 * True when the model packs have something to stand in for the thing as scenery: a model for its
 * main (last) word ("wooden barrel" is a barrel). Looser than `packsHave` (a whole match), for
 * scenery spread over the ground around a land, where a barrel is a fine barrel.
 */
export function packsFit(library: ModelLibrary, name: string): boolean {
  const head = wordsOf(name).at(-1);
  return (
    head !== undefined &&
    library.packs.some((p) => p.catalog.models.some((m) => m.words.includes(head)))
  );
}

/** What came of a world's thing or a game's piece (see `PathOutcome`). */
export type MadeThing = PathOutcome;

/** A game's piece for `makeWorldThings`: a world's thing with its role (moving ones are rigged). */
export type WorldPiece = WorldThing & { role?: PieceRole };

/**
 * The world's things as models (up to `limit` kinds, MAX_WORLD_THINGS by default), and the game's
 * own pieces drawn to belong in it (`pieces`): earlier worlds' models first (the shared library),
 * then the model packs, and only then the made path (`made-path.ts`: drawn from the picture,
 * checked for safety and lookalikes, made into a model, rigged if it moves, shared). With
 * `family`, the packs are skipped: everything in the world is made in the picture's style (one
 * art family), except what earlier worlds already made. Everything is bounded by `deadlineMs`
 * (`PATH_DEADLINE_MS` by default): what's still being made then falls back, and joins the
 * library when it finishes (`onLate`).
 */
export async function makeWorldThings(options: {
  things: readonly WorldThing[];
  /** The world's picture the things come from and the pieces are drawn to match (if any). */
  picture?: Buffer;
  outDir: string;
  library: WorldLibrary;
  draw: Draw;
  /** The safety and lookalike check on each drawn picture (a failure is never made). */
  check: PathMakers['check'];
  /**
   * Makes one model; `triangles` is its budget by size (`THING_TRIANGLES`), `rig` asks for a
   * rig and animations (a piece that moves, whose body can be rigged).
   */
  makeModel: PathMakers['makeModel'];
  /** Whether a moving piece's body can be rigged, asked first (`PathMakers.bodyPlan`). */
  bodyPlan?: PathMakers['bodyPlan'];
  packs?: ModelLibrary;
  limit?: number;
  pieces?: readonly WorldPiece[];
  family?: boolean;
  /**
   * For a flat (2D) game: pieces are pictures, not models (pass `makeSprite` as `makeModel`), so
   * the model packs and the library's models are skipped and nothing is rigged.
   */
  flat?: boolean;
  /** Draw the things together on sheets of nine (`thing-sheet.ts`) instead of one by one. */
  sheet?: boolean;
  /** The game's art style (`pieceStyle`); the house style by default. */
  style?: string;
  /**
   * The game's look (`lookId`): only library pieces made in it are used again, and new ones are
   * shared under it. The house style by default.
   */
  look?: string;
  /** How many are drawn and made at once (default 6). */
  atOnce?: number;
  /** How long it all may take (default `PATH_DEADLINE_MS`). */
  deadlineMs?: number;
  /** A piece that finished after the deadline (it's in the library now). */
  onLate?: (outcome: MadeThing) => void;
  log?: (line: string) => void;
}): Promise<MadeThing[]> {
  const until = Date.now() + (options.deadlineMs ?? PATH_DEADLINE_MS);
  const packs = options.packs ?? loadLibrary();
  mkdirSync(options.outDir, { recursive: true });
  const from = options.picture
    ? [{ data: options.picture.toString('base64'), mimeType: 'image/png' }]
    : [];
  const things = options.things.slice(0, options.limit ?? MAX_WORLD_THINGS);
  const names = new Set(things.map((t) => t.name));
  const pieces = (options.pieces ?? [])
    .filter((p, i, all) => !names.has(p.name) && all.findIndex((o) => o.name === p.name) === i)
    .slice(0, MAX_PIECES);
  const jobs = [
    ...things.map((thing, i) => ({
      idea: thing,
      id: `thing-${i + 1}`,
      prompt: thingPrompt(thing, options.style),
      triangles: THING_TRIANGLES[thing.size ?? 'medium'],
    })),
    ...pieces.map((thing, i) => ({
      idea: options.flat ? { ...thing, moves: false } : thing,
      id: `piece-${i + 1}`,
      prompt: piecePrompt(thing, from.length > 0, options.style, options.flat),
      triangles: THING_TRIANGLES.piece,
    })),
  ];
  // Earlier worlds' models first, then the packs (unless the world makes its own family).
  const results: (MadeThing | undefined)[] = jobs.map(({ idea }) => {
    const reused = fromWorldLibrary(options.library, idea, options.look, options.flat);
    if (reused) return { name: idea.name, ...reused, from: 'library' };
    if (!options.family && !options.flat && packsHave(packs, idea))
      return { name: idea.name, from: 'packs' };
    return undefined;
  });
  const todo = jobs.filter((_, i) => !results[i]);
  // With sheets, the pictures are drawn first, nine together (so they match).
  const sheetPictures = new Map<string, Buffer>();
  if (options.sheet) {
    const sheets: (typeof todo)[] = [];
    for (let i = 0; i < todo.length; i += SHEET_SIZE) sheets.push(todo.slice(i, i + SHEET_SIZE));
    const drawing = Promise.all(
      sheets.map(async (sheet, n) => {
        try {
          const drawn = await options.draw(
            sheetPrompt(
              sheet.map((j) => ({ ...j.idea, piece: j.id.startsWith('piece') })),
              options.style,
            ),
            { from, quality: 'high' },
          );
          const png = Buffer.from(drawn.data, 'base64');
          writeFileSync(join(options.outDir, `sheet-${n + 1}.png`), png);
          const cut = await cutSheet(png, sheet.length);
          sheet.forEach((j, i) => {
            if (cut[i]) sheetPictures.set(j.id, cut[i]);
          });
        } catch (error) {
          options.log?.(`a sheet wasn't drawn: ${String(error)}`);
        }
      }),
    );
    await beforeDeadline(drawing, until);
  }
  const prompts = new Map(todo.map((j) => [j.id, j.prompt]));
  const made = await makePiecesInTime(todo, {
    library: options.library,
    outDir: options.outDir,
    makers: {
      // A thing's cell on its sheet first; drawn alone when there's none (or it's drawn again
      // because the check refused it).
      async draw(_idea, id, offLook) {
        const cut = sheetPictures.get(id);
        if (cut) {
          sheetPictures.delete(id);
          return cut;
        }
        const drawn = await options.draw(prompts.get(id)! + (offLook ? IN_LOOK_AGAIN : ''), {
          from,
        });
        return Buffer.from(drawn.data, 'base64');
      },
      check: options.check,
      makeModel: options.makeModel,
      ...(options.bodyPlan && { bodyPlan: options.bodyPlan }),
    },
    ...(options.look && { look: options.look }),
    deadlineMs: Math.max(0, until - Date.now()),
    ...(options.atOnce !== undefined && { atOnce: options.atOnce }),
    ...(options.onLate && { onLate: options.onLate }),
    ...(options.log && { log: options.log }),
  });
  let next = 0;
  return results.map((r) => r ?? made[next++]!);
}

/** A note for the builder and the Director listing the world's things, so the game has them. */
export function worldThingsNote(look: WorldLook): string {
  return `Things in this world (put them in the level as scenery): ${look.things.map((t) => t.name).join(', ')}.`;
}

/** The slots the platform adds for a world's look. */
export const LOOK_BACKDROP = 'world-backdrop';
export const LOOK_FLOOR = 'world-floor';

/**
 * The game drawn with its world's look: a backdrop slot first in every scene's background
 * (walk-around games: the floor first, the backdrop as the sky around it). The look adds to the
 * hand-made dressing rather than replacing it: a side-view game keeps its backdrop kit (rows of
 * trees, towers, palms drawn in front of the painted backdrop) and an indoor theme keeps its
 * floor, walls and furniture (2026-12-17: stripping them dropped side-view looks from 6.7 to
 * 5.0, `benchmark/LOOKS-DROP.md`). 3D games only; the game code is untouched.
 */
export function withWorldLook(manifest: GameManifest): GameManifest {
  if (manifest.display?.view !== '3d') return manifest;
  const walk = walksAround(manifest);
  const assets = {
    ...manifest.assets,
    [LOOK_BACKDROP]: { kind: 'background' as const },
    ...(walk && { [LOOK_FLOOR]: { kind: 'background' as const } }),
  };
  const lookSlots = new Set([LOOK_BACKDROP, LOOK_FLOOR]);
  const scenes = manifest.scenes.map((scene) => {
    const rest = (scene.background ?? []).filter((l) => !lookSlots.has(l.slot));
    const background = walk
      ? [{ slot: LOOK_FLOOR }, { slot: LOOK_BACKDROP }, ...rest.slice(1)]
      : [{ slot: LOOK_BACKDROP, parallax: 0.15 }, ...rest];
    return { ...scene, background: background.slice(0, 5) };
  });
  return { ...manifest, assets, scenes };
}

/**
 * The look's pictures in a written game (`public/look/`), and the asset-pack entries that use
 * them: the backdrop (and floor) slots and, in a side-on game, the terrain that is plain ground
 * (no model at all, or the place's plain ground block: `plainGround` from `attachModels`) is
 * covered with the ground. Terrain with a model named for it (a log, a palm, a castle wall)
 * keeps it. In a walk-around game terrain is things standing on the floor (a river, a bush):
 * covered with the floor's own picture they'd vanish into it, so they keep their models or
 * shapes.
 */
export function attachWorldLook(
  manifest: GameManifest,
  gameDir: string,
  art: WorldArt,
  picked: Record<string, string>,
  plainGround: ReadonlySet<string> = new Set(),
): Record<string, string> {
  const out = join(gameDir, 'public', 'look');
  mkdirSync(out, { recursive: true });
  copyFileSync(art.backdrop, join(out, 'backdrop.jpg'));
  copyFileSync(art.ground, join(out, 'ground.jpg'));
  // Walk-around games are surrounded by the sky panorama when there is one.
  const walk = walksAround(manifest);
  const sky = walk && art.sky && existsSync(art.sky);
  if (sky) copyFileSync(art.sky!, join(out, 'sky.jpg'));
  if (art.picture && existsSync(art.picture)) {
    mkdirSync(join(gameDir, 'look'), { recursive: true });
    copyFileSync(art.picture, join(gameDir, 'look', `picture${extname(art.picture)}`));
  }
  const pack: Record<string, string> = {
    [LOOK_BACKDROP]: sky ? 'look/sky.jpg' : 'look/backdrop.jpg',
  };
  if (manifest.assets[LOOK_FLOOR]) pack[LOOK_FLOOR] = 'look/ground.jpg';
  if (walk) return pack;
  for (const [slot, def] of Object.entries(manifest.assets))
    if (def.kind === 'terrain' && (!picked[slot] || plainGround.has(slot)))
      pack[slot] = 'look/ground.jpg';
  return pack;
}

/**
 * A world's look for the game (`display.look`): the kind of light the picture has, its colors
 * from the pixels (the sky's, the ground's), and the words for what glows (matched to the
 * game's slots by `withLook`).
 */
export interface LookFromPicture {
  light: LookLight;
  colors: { sky?: string; grass: string };
  glowing: string[];
  /** The picture's land and where its things stand, for a flat walk-around game. */
  layout?: WorldPlan;
}

export function lookFromPicture(
  look: Pick<WorldLook, 'light' | 'glowing'>,
  colors: WorldColors,
): LookFromPicture {
  // Only the ground's color: the sky panorama already carries the picture's own sky, and its
  // averaged color muddied the sky and haze (picture match 6.3 with it, 6.7 without).
  return {
    light: look.light,
    colors: { grass: colors.ground },
    glowing: look.glowing,
    // Nothing reads where the picture's things stand yet, so open hills in the picture's ground
    // (used only when the world has no land model of its own); indoors keeps its walls.
    ...(look.light !== 'indoor' && { layout: OPEN_HILLS }),
  };
}
/**
 * The game drawn with its world's look (3D games): the kind of light and colors, and every
 * slot named for a glowing thing ("lamp" lights "street-lamp") made to glow. A light or color
 * already in the manifest's look is the one the kid asked for in words (`withKidLook`): it wins.
 */
export function withLook(manifest: GameManifest, look: LookFromPicture | undefined): GameManifest {
  if (!look || manifest.display?.view !== '3d') return manifest;
  const asked = manifest.display.look;
  const planned = look.layout && withLayout(manifest, look.layout, asked?.colors?.grass);
  if (planned) manifest = planned.manifest;
  const words = new Set(look.glowing.flatMap(wordsOf));
  const glowing = Object.keys(manifest.assets).filter((slot) =>
    wordsOf(slot).some((w) => words.has(w)),
  );
  const display: GameManifest['display'] = {
    ...manifest.display,
    look: {
      light: asked?.light ?? look.light,
      colors: { ...look.colors, ...asked?.colors },
      ...(glowing.length > 0 && { glowing: glowing.slice(0, 20) }),
      ...(planned && { layout: planned.layout }),
    } satisfies Look,
  };
  return { ...manifest, display };
}

/** The ready worlds' looks, made once with `pnpm world-looks` (`assets/looks/<place>/`). */
export const READY_LOOKS_DIR = join(repoRoot, 'assets', 'looks');

/**
 * The kind of light a setting asks for, from its words ("at night", "at sunset"), or undefined
 * when it names none. A ready look is drawn in one light, so a setting asking for another isn't it.
 */
const LIGHT_WORDS: Record<string, string> = {
  night: 'night',
  nighttime: 'night',
  midnight: 'night',
  dark: 'night',
  moon: 'night',
  moonlight: 'night',
  moonlit: 'night',
  starry: 'night',
  sunset: 'golden',
  sunrise: 'golden',
  dusk: 'golden',
  dawn: 'golden',
  evening: 'golden',
};

/** Where a phrase's words appear in a row in `words`, or -1. */
function phraseAt(words: readonly string[], phrase: readonly string[]): number {
  for (let i = 0; i + phrase.length <= words.length; i++) {
    if (phrase.every((w, j) => words[i + j] === w)) return i;
  }
  return -1;
}

/**
 * The ready look (made with `pnpm world-looks`) of the place a setting is, if it is one of them.
 * Each look lists the phrases that name its place ("forest", "under the sea", "space station");
 * a phrase counts when all its words appear in a row in the setting. The look naming the most
 * words wins ("space station" over "space"), then the one named first ("a castle in the forest"
 * is the castle). A setting asking for a light the look wasn't drawn in ("a forest at night"),
 * or a plan whose kid named the sky's color or another light anywhere (`specKidLook`: the chat's
 * look note, the goal), gets no ready look, so the game is drawn for what the kid asked.
 */
export function readyWorldLook(
  spec: Parameters<typeof lookTextsOf>[0] | undefined,
  dir: string = READY_LOOKS_DIR,
): WorldArt | undefined {
  const setting = spec?.flavor?.setting?.value;
  // A sky the kid named in words isn't the ready look's sky, which its picture would cover.
  const kid = specKidLook(spec);
  if (kid.sky) return undefined;
  const indexFile = join(dir, 'index.json');
  if (!setting || !existsSync(indexFile)) return undefined;
  const words = wordsOf(setting);
  const looks = JSON.parse(readFileSync(indexFile, 'utf8')) as {
    id: string;
    words: string[];
    look?: LookFromPicture;
    layout?: WorldPlan;
  }[];
  let best:
    { id: string; score: number; at: number; look?: LookFromPicture | undefined } | undefined;
  for (const look of looks) {
    for (const phrase of look.words.map(wordsOf)) {
      const at = phrase.length ? phraseAt(words, phrase) : -1;
      if (at < 0) continue;
      const score = phrase.length;
      if (!best || score > best.score || (score === best.score && at < best.at)) {
        best = {
          id: look.id,
          score,
          at,
          look: look.look && { ...look.look, ...(look.layout && { layout: look.layout }) },
        };
      }
    }
  }
  if (!best) return undefined;
  // The time of day the kid asked for anywhere in the plan (a place's own light, under the sea
  // or in space, is the ready look's to match by its words).
  const time = kid.light === 'night' || kid.light === 'golden' ? kid.light : undefined;
  const asked = time ?? words.map((w) => LIGHT_WORDS[w]).find(Boolean);
  const light = best.look?.light ?? 'day';
  if (asked && asked !== light && !(asked === 'night' && light === 'space')) return undefined;
  const art = {
    backdrop: join(dir, best.id, 'backdrop.jpg'),
    ground: join(dir, best.id, 'ground.jpg'),
  };
  const picture = join(dir, best.id, 'picture.jpg');
  const sky = join(dir, best.id, 'sky.jpg');
  return existsSync(art.backdrop) && existsSync(art.ground)
    ? {
        ...art,
        ...(existsSync(sky) && { sky }),
        ...(existsSync(picture) && { picture }),
        ...(best.look && { look: best.look }),
      }
    : undefined;
}
