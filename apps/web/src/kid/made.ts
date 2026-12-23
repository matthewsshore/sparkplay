/**
 * "Make my own" (kid-test critical path): the hero step and the place step each end with a "Make
 * my own" card. The kid says or types their idea, Pixel checks the words (the guided "something
 * else" path), then draws a round of pictures; the kid picks one or asks for a change.
 *
 * - **Hero**: the character alone. The picked picture becomes an animated 3D character in the
 *   background (`makeCharacter` in `@sparkplay/coder-agent`) while the kid carries on; builds
 *   wait for it (`madeModelsFor`) and put it in the game as the player. Once its picture passes
 *   the made path's piece check it joins the shared library too (`shareHero`).
 * - **World**: the place, with the kid's hero in it (their made hero's picture is passed along,
 *   so it looks like the same character). The build uses the kid's words for the setting.
 *
 * Each game's made things live in `<dir>/<game id>/`: `<kind>.json` (where it's at), the pictures
 * (`<kind>-<round>-<i>.png`, served by /made/<game id>/...) and the hero's model (`hero.glb`).
 *
 * Pictures come from OpenAI with `SPARKPLAY_PICTURES=openai` (and its key), checked by Claude when
 * a Claude key is set (else OpenAI's mid model); otherwise from the free dev pictures (the hero
 * cards' and ready worlds' pictures). The 3D character, the world's things and its land are made
 * with the 3D maker `SPARKPLAY_CHARACTERS` turns on (`chosenMaker`): `on` is Ludo.ai (about 18
 * credits a character, 4 a thing), `tripo` is Tripo (about 95 and 20); without one the build uses library
 * models. Everything is drawn, checked and made in the look the kid picked (`pieceStyle`).
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import type * as CoderAgentModule from '@sparkplay/coder-agent';
import type { LookFromPicture, MadeModel } from '@sparkplay/coder-agent';
import type { Maker } from '@sparkplay/agents';
import type { ModelClient } from '@sparkplay/model';
import { petOf, type WorldPicture } from '@sparkplay/pixel';
import {
  describeKidLook,
  HOUSE_LOOK,
  lookId,
  pieceStyle,
  specKidLook,
  styleText,
  styleView,
  type GameSpecDraft,
} from '@sparkplay/spec';
import { APP_DIR, getDb } from '@/db/client';
import { recordCreditsLater, recordSpendLater, spendingClient, spendingDraw } from '@/spend/spend';
import { singleton } from '@/singleton';

export const MADE_DIR = process.env.SPARKPLAY_MADE_DIR ?? join(APP_DIR, '.data', 'made');
/** Pictures per round, and at most this many rounds (like world pictures). */
export const MADE_PICTURES = 3;
export const MAX_MADE_ROUNDS = 5;
/**
 * How long a build waits for what's being made for its game (the hero, the world's art, the
 * pieces) before going on without it: `SPARKPLAY_MADE_WAIT_S`, 10 minutes by default. The
 * pieces' own path stops waiting sooner (`PATH_DEADLINE_MS`, 6 minutes).
 */
export const MADE_WAIT_MS = (Number(process.env.SPARKPLAY_MADE_WAIT_S) || 600) * 1000;

export type MadeKind = 'hero' | 'world';
export type MadeStatus = 'describing' | 'drawing' | 'pictures' | 'making' | 'ready' | 'failed';

/** A made world's art: its pictures, its land model, and its look for the game. */
export interface WorldArtFiles {
  backdrop: string;
  ground: string;
  sky?: string;
  land?: string;
  look?: LookFromPicture;
}

export interface Made {
  status: MadeStatus;
  /** The kid's words (checked by Pixel, personal details removed). */
  description?: string;
  rounds: { pictures: WorldPicture[]; change?: string }[];
  /** The picked picture's id. */
  chosen?: string;
  /** The hero's 3D model, once made. */
  model?: string;
  /** The model moves without a rig: how the SDK moves it in code (`MadeModel.motion`). */
  motion?: CoderAgentModule.MovingFile['motion'];
  /** The hero's model in the shared library, once its picture passed the piece check. */
  shared?: string;
  /** A world's look, read from the picked picture (what to collect, its key things). */
  look?: {
    collect: string;
    ground?: string;
    things: WorldThingWords[];
    light?: string;
    glowing?: string[];
  };
  /** A world's art drawn from the picture (and its land model), and its things made as models. */
  art?: WorldArtFiles;
  /** The world's things and the game's pieces made for it (`piece`), with their models. */
  things?: MadeThingFile[];
  error?: string;
}

/** A thing made for a world: one of its kinds (scenery) or a piece of the game (`piece`). */
export interface MadeThingFile {
  name: string;
  file?: string;
  piece?: boolean;
  /** How big the thing is (from the picture's reading): its size and copies on the land. */
  size?: ThingSize;
  /** Made with a rig and animations (it moves: a friend, a pet, a walking danger). */
  rigged?: boolean;
  /** It moves without a rig: how the SDK moves it in code. */
  motion?: CoderAgentModule.MovingFile['motion'];
  /** The look a game's piece was made in (`lookId`): made again if the kid picks another. */
  look?: string;
  /** Why it wasn't made (the made path's step and reason): the build used a fallback. */
  failed?: { step: string; reason: string };
}

/** One of a world's things as read from its picture. */
export interface WorldThingWords {
  name: string;
  description: string;
  size?: ThingSize;
}
type ThingSize = 'small' | 'medium' | 'large';

/** A piece of the game the world's style is given to: a danger, the thing to collect, a friend. */
export interface GamePiece {
  name: string;
  /** What it is in the game ("a danger", "something to collect"). */
  description: string;
  /** Its role: the moving ones (an enemy, a pet, a friend) are made rigged and animated. */
  role?: CoderAgentModule.PieceRole;
}

/** How many of the world's things the plan names (as many as are made for it). */
const MAX_PLAN_THINGS = 3;

const coderAgent = (): Promise<typeof CoderAgentModule> =>
  import(/* turbopackIgnore: true */ '@sparkplay/coder-agent');
const dirOf = (gameId: string) => join(MADE_DIR, gameId);
const jobs = () => singleton('made-jobs', () => new Map<string, Promise<void>>());
const jobKey = (gameId: string, kind: MadeKind) => `${gameId}:${kind}`;

export function readMade(gameId: string, kind: MadeKind): Made | undefined {
  const file = join(dirOf(gameId), `${kind}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Made) : undefined;
}

function save(gameId: string, kind: MadeKind, made: Made): Made {
  mkdirSync(dirOf(gameId), { recursive: true });
  writeFileSync(join(dirOf(gameId), `${kind}.json`), `${JSON.stringify(made, null, 2)}\n`);
  return made;
}

/** The picked picture, once there is one. */
export function chosenPicture(made: Made | undefined): WorldPicture | undefined {
  return made?.rounds.flatMap((r) => r.pictures).find((p) => p.id === made.chosen);
}

/** The "Make my own" screen shows while the kid describes, waits for or picks pictures. */
export function picking(made: Made | undefined): boolean {
  return !!made && !made.chosen && made.status !== 'ready';
}

function runJob(gameId: string, kind: MadeKind, job: () => Promise<void>) {
  const running = jobs();
  const key = jobKey(gameId, kind);
  if (running.has(key)) return;
  const promise = job()
    .catch((error: unknown) => {
      console.error(`[made] ${gameId} ${kind}:`, error);
      const made = readMade(gameId, kind);
      if (made)
        save(gameId, kind, {
          ...made,
          status: 'failed',
          error: (error instanceof Error ? error.message : String(error)).slice(0, 300),
        });
    })
    .finally(() => running.delete(key));
  running.set(key, promise);
}

/** Waits for a background job (builds and tests). */
export async function madeJob(gameId: string, kind: MadeKind): Promise<void> {
  await jobs().get(jobKey(gameId, kind));
}

/** Removes a kind's files (its state, pictures and model). */
function clear(gameId: string, kind: MadeKind) {
  const dir = dirOf(gameId);
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir))
    if (f.startsWith(`${kind}.`) || f.startsWith(`${kind}-`))
      rmSync(join(dir, f), { recursive: true, force: true });
}

/** "Make my own" tapped: ask the kid about it. */
export function startMaking(gameId: string, kind: MadeKind): Made {
  clear(gameId, kind);
  return save(gameId, kind, { status: 'describing', rounds: [] });
}

/** Back to the ready-made cards. */
export function cancelMade(gameId: string, kind: MadeKind): void {
  clear(gameId, kind);
}

export interface DrawInput {
  kind: MadeKind;
  description: string;
  round: number;
  count: number;
  change?: string;
  outDir: string;
  urlPrefix: string;
  /** For a world: the kid's hero in words, and the picture of their made hero if they made one. */
  hero?: { description: string; picture?: string };
}

export interface Drawing {
  /** The game's look (`lookId`), kept with every piece made; the house style by default. */
  look?: string;
  /** Draws a round (real pictures or dev ones). */
  draw: (input: DrawInput) => Promise<WorldPicture[]>;
  /** Makes the hero's 3D model from the picked picture, or undefined to use a library model. */
  makeModel?: (input: {
    picture: string;
    outDir: string;
    /** The kid's words for it. */
    description: string;
  }) => Promise<CoderAgentModule.MovingFile>;
  /**
   * The made path's safety, lookalike and look check (`checkPiecePicture`): a made hero whose picture
   * passes it joins the shared library. Undefined: the hero is used in this game only.
   */
  checkPiece?: CoderAgentModule.PathMakers['check'];
  /** Reads a world's look from its picked picture (undefined: the plan keeps the kid's words). */
  readLook?: (input: { picture: string; words: string }) => Promise<{
    collect: string;
    ground?: string;
    things: WorldThingWords[];
    /** The kind of light in the picture and the things that glow (the game's look). */
    light?: string;
    glowing?: string[];
  }>;
  /** The game is flat (2D): its pieces are pictures cut out as sprites, not models. */
  flat?: boolean;
  /**
   * Makes the game's pieces: models with the 3D maker, or sprites for a flat game (undefined:
   * `SPARKPLAY_CHARACTERS` isn't set, or no real pictures; the packs' models or shapes are used).
   */
  makePieces?: (input: {
    pieces: GamePiece[];
    /** The kid's world picture to match, if they made one. */
    picture?: string;
    outDir: string;
    /** A piece made after the path's deadline (the build went on without it). */
    onLate?: (piece: MadeThingFile) => void;
  }) => Promise<MadeThingFile[]>;
  /** Draws a world's art from the picture and makes its things (undefined: the usual look). */
  makeLook?: (input: {
    picture: string;
    things: WorldThingWords[];
    /** The game's pieces, made in the world's style when a 3D maker is set. */
    pieces?: GamePiece[];
    /** What the ground is, as read from the picture. */
    ground?: string;
    /** The kind of light and the glowing things, as read from the picture. */
    light?: string;
    glowing?: string[];
    outDir: string;
  }) => Promise<{
    art: WorldArtFiles;
    things: MadeThingFile[];
  }>;
}

/** The kid's words passed Pixel's check: draw the first round. */
export function describe(
  gameId: string,
  kind: MadeKind,
  description: string,
  drawing: Drawing,
  hero?: DrawInput['hero'],
): void {
  save(gameId, kind, { status: 'drawing', description, rounds: [] });
  drawRound(gameId, kind, drawing, undefined, hero);
}

/** The kid asked for a change: draw another round from the last one. */
export function changeMade(
  gameId: string,
  kind: MadeKind,
  change: string,
  drawing: Drawing,
  hero?: DrawInput['hero'],
): string | void {
  const made = readMade(gameId, kind);
  if (!made?.description || made.status !== 'pictures') return 'Wait for the pictures first!';
  if (made.rounds.length >= MAX_MADE_ROUNDS) return "That's all the changes for now. Pick one!";
  save(gameId, kind, { ...made, status: 'drawing' });
  drawRound(gameId, kind, drawing, change.trim().slice(0, 120), hero);
}

function drawRound(
  gameId: string,
  kind: MadeKind,
  drawing: Drawing,
  change?: string,
  hero?: DrawInput['hero'],
) {
  runJob(gameId, kind, async () => {
    const made = readMade(gameId, kind)!;
    const pictures = await drawing.draw({
      kind,
      description: made.description!,
      round: made.rounds.length + 1,
      count: MADE_PICTURES,
      ...(change && { change }),
      outDir: dirOf(gameId),
      urlPrefix: `/made/${gameId}`,
      ...(hero && { hero }),
    });
    save(gameId, kind, {
      ...readMade(gameId, kind)!,
      status: 'pictures',
      rounds: [...made.rounds, { pictures, ...(change && { change }) }],
    });
  });
}

/** The kid picked a picture. A hero then becomes a 3D character in the background. */
export function chooseMade(
  gameId: string,
  kind: MadeKind,
  pictureId: string,
  drawing: Drawing,
): string | void {
  const made = readMade(gameId, kind);
  const picture = made?.rounds.flatMap((r) => r.pictures).find((p) => p.id === pictureId);
  if (!made || !picture) return "That picture isn't here any more. Pick another!";
  if (kind === 'world') return 'Pick a world with chooseWorld.';
  if (!drawing.makeModel) {
    save(gameId, kind, { ...made, chosen: pictureId, status: 'ready' });
    return;
  }
  save(gameId, kind, { ...made, chosen: pictureId, status: 'making' });
  const make = drawing.makeModel;
  const check = drawing.checkPiece;
  runJob(gameId, kind, async () => {
    const file = pictureFile(gameId, picture);
    const model = await make({
      picture: file,
      outDir: dirOf(gameId),
      description: made.description ?? '',
    });
    save(gameId, kind, {
      ...readMade(gameId, kind)!,
      status: 'ready',
      model: model.file,
      ...(model.motion && { motion: model.motion }),
    });
    if (check && made.description)
      await shareHero(gameId, made.description, file, model, check, drawing.look);
  });
}

/**
 * The kid's made hero joins the shared library once its picture passes the same safety and
 * lookalike check as every made piece (`shareChecked`), so the next kid who names it gets it.
 * One that fails, or a check that can't answer, stays in this game only.
 */
async function shareHero(
  gameId: string,
  description: string,
  picture: string,
  model: CoderAgentModule.MovingFile,
  check: CoderAgentModule.PathMakers['check'],
  look?: string,
): Promise<void> {
  const { shareChecked } = await coderAgent();
  const result = await shareChecked({
    library: { dir: LIBRARY_DIR },
    idea: { name: plainName(description), description, role: 'hero' },
    picture: readFileSync(picture),
    made: model,
    check,
    ...(look && { look }),
  });
  if (result.shared) {
    save(gameId, 'hero', { ...readMade(gameId, 'hero')!, shared: result.shared });
    console.log(`[made] the hero joined the shared library: ${result.shared}`);
  } else console.log(`[made] the hero wasn't shared: ${result.refused ?? ''}`);
}

/**
 * The kid picked a picture of their world: its look is read at once (what to collect and its key
 * things, for the plan), then its art is drawn and its things made in the background. Returns the
 * look for the plan, or an error for the kid.
 */
export async function chooseWorld(
  gameId: string,
  pictureId: string,
  drawing: Drawing,
  pieces: readonly GamePiece[] = [],
): Promise<{ look?: { collect: string; things: string[] }; error?: string }> {
  const made = readMade(gameId, 'world');
  const picture = made?.rounds.flatMap((r) => r.pictures).find((p) => p.id === pictureId);
  if (!made || !picture) return { error: "That picture isn't here any more. Pick another!" };
  const file = pictureFile(gameId, picture);
  let look: Made['look'];
  if (drawing.readLook) {
    try {
      look = await drawing.readLook({ picture: file, words: made.description ?? '' });
    } catch (error) {
      // Without the reading the plan keeps the kid's words; the game still gets built.
      console.error(`[made] ${gameId}: reading the world's look failed:`, error);
    }
  }
  const make = drawing.makeLook;
  save(gameId, 'world', {
    ...made,
    chosen: pictureId,
    status: make ? 'making' : 'ready',
    ...(look && { look }),
  });
  if (make)
    runJob(gameId, 'world', async () => {
      const { art, things } = await make({
        picture: file,
        things: look?.things ?? [],
        // The world's own thing to collect, then the dangers and friends the kid picked.
        pieces: [
          ...(look?.collect ? [{ name: look.collect, description: 'something to collect' }] : []),
          ...pieces,
        ],
        ...(look?.ground && { ground: look.ground }),
        ...(look?.light && { light: look.light }),
        ...(look?.glowing && { glowing: look.glowing }),
        outDir: join(dirOf(gameId), 'world-look'),
      });
      save(gameId, 'world', { ...readMade(gameId, 'world')!, status: 'ready', art, things });
    });
  // The plan names the few things made for the world (the rest only scatter around it).
  return look
    ? {
        look: {
          collect: look.collect,
          things: look.things.slice(0, MAX_PLAN_THINGS).map((t) => t.name),
        },
      }
    : {};
}

/**
 * The game's pieces in a plan that a world gives its style to: its dangers (hazards and
 * enemies). The thing to collect is the world's own (read from the picture).
 */
export function piecesOf(
  draft: {
    flavor: {
      hazards?: { value: readonly { name: string }[] } | undefined;
      enemies?: { value: readonly { name: string }[] } | undefined;
      collectibles?: { value: readonly { name: string }[] } | undefined;
      powerUps?: { value: readonly { name: string }[] } | undefined;
    };
    notes?: readonly { value: string }[];
  },
  design?: { things: readonly { id: string; role: string; description: string }[] },
): GamePiece[] {
  const named = (
    list: readonly { name: string }[] | undefined,
    description: string,
    role: CoderAgentModule.PieceRole,
  ) => (list ?? []).map((d) => ({ name: plainName(d.name), description, role }));
  const pet = draft.notes && petOf(draft.notes);
  // The Game Director's design names every thing in the game (a danger the kid typed may only be
  // in a note of the plan: the full run's grumpy snowmen), with its own description to draw from.
  const designed = (design?.things ?? [])
    .filter((t) => DESIGN_PIECE_ROLES.has(t.role))
    .map((t) => ({
      name: plainName(t.id.replace(/-/g, ' ')),
      description: t.description,
      role: t.role as CoderAgentModule.PieceRole,
    }));
  const pieces: GamePiece[] = [
    ...designed,
    ...named(draft.flavor.hazards?.value, 'a danger in the game', 'hazard'),
    ...named(draft.flavor.enemies?.value, 'a danger in the game', 'enemy'),
    ...named(draft.flavor.collectibles?.value, 'something to collect', 'collectible'),
    ...named(draft.flavor.powerUps?.value, 'a power-up', 'power-up'),
    ...(pet
      ? [{ name: plainName(pet), description: 'a pet that follows the hero', role: 'pet' as const }]
      : []),
  ];
  return pieces.filter((p, i) => p.name && pieces.findIndex((o) => o.name === p.name) === i);
}

/** The design's things that are the game's pieces (not its ground or scenery). */
const DESIGN_PIECE_ROLES = new Set([
  'collectible',
  'enemy',
  'hazard',
  'power-up',
  'goal',
  'helper',
]);

/** A piece's name as a model knows it: lower case, without "a", "an" or "the" in front. */
function plainName(name: string): string {
  return name
    .toLowerCase()
    .replace(/^(a|an|the)\s+/, '')
    .trim();
}

/** The game's pieces made for it (`startPieces`): what was asked for and what came of it. */
export interface PiecesState {
  things: MadeThingFile[];
}

const piecesFile = (gameId: string) => join(dirOf(gameId), 'pieces.json');

export function readPieces(gameId: string): PiecesState | undefined {
  const file = piecesFile(gameId);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as PiecesState) : undefined;
}

/** Whether a game's piece is in this look (one from before looks were kept counts as in it). */
const pieceInLook = (piece: MadeThingFile, look: string) => (piece.look ?? look) === look;

/** A flat game's piece is a picture; any other is a model. */
const isSprite = (file: string) => file.endsWith('.png');

const piecesKey = (gameId: string) => `${gameId}:pieces`;

function writePieces(gameId: string, state: PiecesState): void {
  mkdirSync(dirOf(gameId), { recursive: true });
  writeFileSync(piecesFile(gameId), `${JSON.stringify(state, null, 2)}\n`);
}

/**
 * Makes the plan's pieces nobody has a model for yet (a shark the kid typed as a danger: the
 * adult test's stayed a stand-in shape), in the background: matched against the shared library
 * and the model packs first, else drawn (to match the kid's world picture when there is one)
 * and made with the 3D maker. A flat game's are drawn and cut out as sprites instead. Started when
 * the plan is ready and again when a build starts (it picks up what's new); builds wait for it.
 * Without real pictures and `SPARKPLAY_CHARACTERS` set it does nothing.
 */
export function startPieces(
  gameId: string,
  draft: Parameters<typeof piecesOf>[0],
  drawing: Drawing,
  design?: Parameters<typeof piecesOf>[1],
): void {
  const make = drawing.makePieces;
  if (!make) return;
  const look = drawing.look ?? HOUSE_LOOK;
  const running = jobs();
  const key = piecesKey(gameId);
  const before = running.get(key);
  const job = (async () => {
    // After the last round of pieces, but never stuck behind one that doesn't finish.
    if (before) await (await coderAgent()).beforeDeadline(before, Date.now() + MADE_WAIT_MS);
    // A piece made in another look (the kid changed their mind) is made again in this one, and
    // so is a model when the game is now flat (or a sprite when it no longer is).
    const serves = (t: MadeThingFile) =>
      pieceInLook(t, look) && (!t.file || isSprite(t.file) === (drawing.flat ?? false));
    const tried = new Set((readPieces(gameId)?.things ?? []).filter(serves).map((t) => t.name));
    const pieces = piecesOf(draft, design).filter((p) => !tried.has(p.name));
    if (pieces.length === 0) return;
    const world = readMade(gameId, 'world');
    const chosen = chosenPicture(world);
    const picture = chosen && pictureFile(gameId, chosen);
    const made = await make({
      pieces,
      ...(picture && existsSync(picture) && { picture }),
      outDir: join(dirOf(gameId), 'pieces'),
      // A piece made after the deadline: this game's next build gets it (the library has it).
      onLate: (late) => {
        if (!late.file) return;
        const before = readPieces(gameId)?.things ?? [];
        const same = (t: MadeThingFile) => t.name === late.name && pieceInLook(t, look);
        const piece = { ...late, look };
        const things = before.some(same)
          ? before.map((t) => (same(t) && !t.file ? piece : t))
          : [...before, piece];
        writePieces(gameId, { things });
        console.log(`[made] ${late.name} was made after its build started`);
      },
    });
    console.log(
      `[made] the game's pieces: ${made.map((t) => `${t.name} (${t.file ? 'made' : (t.failed?.step ?? 'packs')})`).join(', ')}`,
    );
    writePieces(gameId, {
      things: [...(readPieces(gameId)?.things ?? []), ...made.map((t) => ({ ...t, look }))],
    });
  })();
  const quiet = job.catch((error: unknown) => {
    console.error(`[made] ${gameId} pieces:`, error);
  });
  running.set(key, quiet);
  void quiet.then(() => {
    if (running.get(key) === quiet) running.delete(key);
  });
}

/** A picture's file on disk. */
export function pictureFile(gameId: string, picture: WorldPicture): string {
  return join(dirOf(gameId), picture.url.split('/').pop()!);
}

/** The kid's hero for a world's pictures: their words, and their made hero's picture if any. */
export function heroForWorld(
  gameId: string,
  description: string | undefined,
): DrawInput['hero'] | undefined {
  const hero = readMade(gameId, 'hero');
  const picture = chosenPicture(hero);
  const words = hero?.description ?? description;
  if (!words) return undefined;
  return { description: words, ...(picture && { picture: pictureFile(gameId, picture) }) };
}

/**
 * The models made for a game, for its build: the kid's hero once it's made (waiting for it if
 * it's still being made). A hero that failed to make is left out (the build uses a library model).
 */
export async function madeModelsFor(gameId: string, look?: string): Promise<MadeModel[]> {
  return (await madeFor(gameId, look)).models;
}

/**
 * What a game's build gets from "Make my own" (waiting for anything still being made): the kid's
 * hero as the player, the world's made things (matched to the level's slots by their names), the
 * shared library's things, and the world's art. Pieces and library things only in the game's
 * `look` (`lookId`). Anything that failed to make is left out (the build uses the usual look).
 */
export async function madeFor(
  gameId: string,
  look: string = HOUSE_LOOK,
): Promise<{
  models: MadeModel[];
  look?: Omit<WorldArtFiles, 'look'> & {
    picture?: string;
    look?: LookFromPicture;
    scenery?: CoderAgentModule.SceneryThing[];
  };
}> {
  // A build never waits forever: what's still being made then is left out (the usual look).
  const { beforeDeadline } = await coderAgent();
  const waited = await beforeDeadline(
    Promise.all([madeJob(gameId, 'hero'), madeJob(gameId, 'world'), jobs().get(piecesKey(gameId))]),
    Date.now() + MADE_WAIT_MS,
  );
  if (!waited)
    console.log(
      `[made] ${gameId}: still making after ${MADE_WAIT_MS / 1000} s, the build goes on without it`,
    );
  const models: MadeModel[] = [];
  const hero = readMade(gameId, 'hero');
  if (hero?.status === 'ready' && hero.model && existsSync(hero.model)) {
    const words = (hero.description ?? '').toLowerCase().match(/[a-z]+/g) ?? [];
    models.push({
      id: 'made-hero',
      file: hero.model,
      kinds: ['hero'],
      words,
      player: true,
      ...(hero.motion && { motion: hero.motion }),
    });
  }
  // The picked hero picture, cut out: a flat (2D) game draws it as the player (3D games skip it).
  const sprite = await heroSprite(gameId, hero);
  if (sprite) {
    const words = (hero?.description ?? '').toLowerCase().match(/[a-z]+/g) ?? [];
    models.push({
      id: 'made-hero-sprite',
      file: sprite,
      kinds: ['hero'],
      words,
      player: true,
      sprite: true,
    });
  }
  const world = readMade(gameId, 'world');
  const { THING_KINDS, worldLibraryModels } = await coderAgent();
  const madeThings = (world?.things ?? []).filter((t) => t.file && existsSync(t.file));
  for (const [i, thing] of madeThings.entries())
    if (thing.file)
      models.push({
        id: `made-thing-${i + 1}`,
        file: thing.file,
        kinds: [...THING_KINDS],
        words: thing.name.toLowerCase().match(/[a-z]+/g) ?? [],
        ...(thing.motion && { motion: thing.motion }),
      });
  // The game's own pieces (a shark, a pet), wherever a slot names them.
  const { MODEL_KINDS } = await coderAgent();
  for (const [i, piece] of (readPieces(gameId)?.things ?? []).entries())
    if (piece.file && pieceInLook(piece, look) && existsSync(piece.file))
      models.push({
        id: `made-piece-${i + 1}`,
        file: piece.file,
        kinds: [...MODEL_KINDS],
        words: piece.name.toLowerCase().match(/[a-z]+/g) ?? [],
        ...(piece.motion && { motion: piece.motion }),
        ...(isSprite(piece.file) && { sprite: true }),
      });
  // Then everything earlier worlds made (the shared library), wherever a slot names it.
  const own = new Set(models.map((m) => m.file));
  models.push(...worldLibraryModels({ dir: LIBRARY_DIR }, look).filter((m) => !own.has(m.file)));
  const art = world?.status === 'ready' ? world.art : undefined;
  const scenery = await sceneryFor(world, madeThings, look);
  // The picked picture goes with the look, kept beside the game for the picture-match judge.
  const chosen = chosenPicture(world);
  const picture = chosen && pictureFile(gameId, chosen);
  return {
    models,
    ...(art &&
      existsSync(art.backdrop) &&
      existsSync(art.ground) && {
        look: {
          backdrop: art.backdrop,
          ground: art.ground,
          ...(art.sky && existsSync(art.sky) && { sky: art.sky }),
          ...(art.land && existsSync(art.land) && { land: art.land }),
          ...(art.look && { look: art.look }),
          // The world's made kinds of thing, spread over its land as scenery.
          ...(scenery.length > 0 && { scenery }),
          ...(picture && existsSync(picture) && { picture }),
        },
      }),
  };
}

/**
 * The kid's picked hero picture cut out as a sprite for flat games (`cutOutSprite`), kept beside
 * the pictures (`hero-sprite-<picture id>.png`) and made once. Undefined when there's no picked
 * picture or no hero stands out from its background (the game keeps its usual look).
 */
export async function heroSprite(
  gameId: string,
  hero: Made | undefined,
): Promise<string | undefined> {
  const chosen = hero?.status === 'ready' ? chosenPicture(hero) : undefined;
  if (!chosen) return undefined;
  const picture = pictureFile(gameId, chosen);
  if (!existsSync(picture)) return undefined;
  const file = join(dirOf(gameId), `hero-sprite-${chosen.id}.png`);
  if (existsSync(file)) return file;
  try {
    const sprite = await (await coderAgent()).cutOutSprite(readFileSync(picture));
    if (!sprite) {
      console.log(`[made] ${gameId}: couldn't cut the hero out of its picture; usual look`);
      return undefined;
    }
    writeFileSync(file, sprite);
    return file;
  } catch (error) {
    console.log(`[made] ${gameId}: hero sprite failed (${String(error)}); usual look`);
    return undefined;
  }
}

/** The title card shows the hero about 200 pixels tall: sharp on a tablet's screen. */
const CUTOUT_SIZE = 512;

/**
 * The page address of the kid's picked hero picture cut out from its background, for the title
 * card (`hero-cutout-<picture id>.png`, made once; ready as soon as a picture is picked, while the
 * 3D character is still being made). The picture itself when nothing stands out to cut out.
 */
export async function heroCutout(gameId: string): Promise<string | undefined> {
  const chosen = chosenPicture(readMade(gameId, 'hero'));
  if (!chosen) return undefined;
  const picture = pictureFile(gameId, chosen);
  const name = `hero-cutout-${chosen.id}.png`;
  const file = join(dirOf(gameId), name);
  const url = `${chosen.url.slice(0, chosen.url.lastIndexOf('/'))}/${name}`;
  if (existsSync(file)) return url;
  try {
    const cut = await (
      await coderAgent()
    ).cutOutSprite(readFileSync(picture), { square: false, size: CUTOUT_SIZE });
    if (!cut) return chosen.url;
    writeFileSync(file, cut);
    return url;
  } catch (error) {
    console.log(`[made] ${gameId}: hero cut-out failed (${String(error)}); the picture as it is`);
    return chosen.url;
  }
}

/**
 * One art family per world (TASKS 13, part 2): the world's 20-30 kinds of thing and the game's
 * pieces each drawn from the picture and made, the kinds spread over the land. Off: measured on
 * the candy world (2026-11-24, `benchmark/results/art-family-2026-11-24/`) it looked less like one
 * family (4.0-5.0 against 5.5) and less readable (4.0-5.0 against 6.5), because separate drawings
 * don't share one style. Off until the family is drawn together (one sheet); on to try it with
 * `SPARKPLAY_ONE_FAMILY=on`.
 */
export const ONE_FAMILY = process.env.SPARKPLAY_ONE_FAMILY === 'on';

/**
 * The world's things to spread over its land: with one art family, its made kinds; otherwise its
 * made things and the other kinds its picture showed that the model packs or earlier worlds have
 * (never a stand-in shape), over the ground around the land only (an expansive world).
 */
async function sceneryFor(
  world: Made | undefined,
  madeThings: readonly MadeThingFile[],
  look: string,
): Promise<CoderAgentModule.SceneryThing[]> {
  const kinds = madeThings.filter((t) => !t.piece);
  if (ONE_FAMILY) return kinds.map((t) => ({ name: t.name, ...(t.size && { size: t.size }) }));
  const ca = await coderAgent();
  const packs = ca.loadLibrary();
  const made = new Set(kinds.map((t) => t.name));
  const others = (world?.look?.things ?? []).filter(
    (t) =>
      !made.has(t.name) &&
      (ca.packsFit(packs, t.name) ||
        ca.fromWorldLibrary({ dir: LIBRARY_DIR }, t, look) !== undefined),
  );
  const sizeOf = (name: string) => world?.look?.things.find((t) => t.name === name)?.size;
  const madeKinds = kinds.map((t) => ({ name: t.name, light: false }));
  // The packs' models are light (low-poly), so many more of them fit.
  const packKinds = others.map((t) => ({ name: t.name, light: true }));
  return [...madeKinds, ...packKinds].map(({ name, light }) => {
    const size = sizeOf(name);
    return { name, ...(size && { size }), outsideOnly: true, ...(light && { light }) };
  });
}

/**
 * The 3D maker `SPARKPLAY_CHARACTERS` turns on: `on` is Ludo, the default maker (Matt's pick,
 * 2026-12-21), `ludo` or `tripo` names one. Unset (or anything else) makes nothing: a deploy
 * never starts spending credits without someone turning it on.
 */
export const DEFAULT_MAKER: Maker = 'ludo';
export function chosenMaker(env: Record<string, string | undefined>): Maker | undefined {
  const value = env.SPARKPLAY_CHARACTERS;
  if (value === 'on') return DEFAULT_MAKER;
  return value === 'ludo' || value === 'tripo' ? value : undefined;
}

/**
 * Makes a model with the chosen maker (both take the same options and give the same result), its
 * credits written to the credit log.
 */
async function makeWith(maker: Maker, options: CoderAgentModule.MakeCharacterOptions) {
  const ca = await coderAgent();
  const counted: CoderAgentModule.MakeCharacterOptions = {
    ...options,
    onCredits: (credits) => recordCreditsLater(getDb, maker, credits),
  };
  return maker === 'ludo' ? ca.makeLudoModel(counted) : ca.makeCharacter(counted);
}

/** The look the kid asked for in a plan, in words for a picture ("black sky, at night"), if any. */
export function askedLookWords(draft: GameSpecDraft | undefined): string | undefined {
  return describeKidLook(specKidLook(draft)) || undefined;
}

/**
 * The real drawing (OpenAI pictures, Ludo or Tripo models) or the free dev one, from the environment.
 * A flat (2D) game ("Flat, like a drawing") gets its pictures drawn flat and nothing 3D: no hero
 * model, no world art, things or land (a flat game draws none of them, so they would only cost
 * money). Its pieces are drawn, checked and cut out as sprites (about 5 cents each) when
 * `SPARKPLAY_CHARACTERS` is set, the same switch as 3D pieces, though no 3D maker is called.
 */
export function madeDrawing(
  env: Record<string, string | undefined> = process.env,
  /** The game's art style (the plan's `artStyle`: a style card or the kid's words). */
  artStyle?: string,
  /** The look the kid asked for in words ("black sky, at night"): a world's pictures show it. */
  look?: string,
  /** How the game is drawn (the plan's `view`); the art style's own view wins when it has one. */
  view?: '2d' | '3d',
): Drawing {
  const real = env.SPARKPLAY_PICTURES === 'openai';
  const flat = (styleView(artStyle) ?? view) === '2d';
  // Making pieces has one switch for every game: a deploy never starts new spending by itself.
  const making = chosenMaker(env);
  const maker = flat ? undefined : making;
  // Every picture and model for the game asks for its style, so its art is one family.
  const style = styleText(artStyle);
  // The same look for one thing drawn alone to become a model (no sky or place in it).
  const alone = pieceStyle(artStyle);
  const madeLook = lookId(artStyle);
  // Only a look the kid picked (or said) is checked for; without one there's none to miss.
  const wanted = artStyle?.trim() ? { style, alone } : undefined;
  return {
    look: madeLook,
    ...(flat && { flat }),
    async draw(input) {
      if (!real) return devPictures(input);
      const pixel = await import('@sparkplay/pixel');
      const model = await import('@sparkplay/model');
      // Claude checks pictures when it can (the model Pixel uses with kids).
      const spend = await pictureSpend();
      const checker = spend.client(
        env.SPARKPLAY_ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY
          ? new model.AnthropicModelClient()
          : new model.OpenAIModelClient('gpt-6.1-terra'),
      );
      const options = {
        outDir: input.outDir,
        urlPrefix: input.urlPrefix,
        checker,
        draw: spend.draw,
      };
      if (input.kind === 'hero')
        return pixel.characterPictures(
          { ...input, ...(wanted && { style: wanted.alone }), ...(flat && { view: '2d' }) },
          options,
        );
      return pixel.ownWorldPictures(
        {
          description: input.description,
          round: input.round,
          count: input.count,
          ...(wanted && { style: wanted.style }),
          ...(flat && { view: '2d' as const }),
          ...(look && { look }),
          ...(input.change && { change: input.change }),
          ...(input.hero && {
            hero: {
              description: input.hero.description,
              ...(input.hero.picture && { picture: readFileSync(input.hero.picture) }),
            },
          }),
        },
        options,
      );
    },
    ...(real && {
      async readLook({ picture, words }: { picture: string; words: string }) {
        const ca = await coderAgent();
        // As many kinds as the 3D maker can afford to make (Ludo: a world's 25-50 kinds).
        const reader = (await pictureSpend()).client(await lookReader(env));
        const look = await ca.readWorldLook(reader, readFileSync(picture), words, {
          // (Otherwise enough to fill an expansive world: the first few are made, the rest
          // scatter where the model packs or earlier worlds have them.)
          kinds: maker && ONE_FAMILY ? ca.WORLD_KINDS[maker] : ca.EXPANSE_KINDS,
        });
        return {
          collect: look.collect,
          ground: look.ground,
          things: look.things,
          light: look.light,
          glowing: look.glowing,
        };
      },
    }),
    // A world's art, things and land are for 3D games: a flat game draws none of them.
    ...(real &&
      !flat && {
        async makeLook({
          picture,
          things,
          pieces,
          ground,
          light,
          glowing,
          outDir,
        }: {
          picture: string;
          things: WorldThingWords[];
          pieces?: GamePiece[];
          ground?: string;
          light?: string;
          glowing?: string[];
          outDir: string;
        }) {
          const ca = await coderAgent();
          const model = { openaiImage: (await pictureSpend()).draw };
          const image = readFileSync(picture);
          const check = await pieceCheck(env, wanted?.alone);
          const body = maker && (await bodyPlanFor(maker, env));
          const [art, made, land] = await Promise.all([
            ca.drawWorldArt({
              picture: image,
              outDir,
              draw: model.openaiImage,
              ...(ground && { ground }),
            }),
            // Things are made only with the 3D maker on; otherwise the packs' models are used.
            maker
              ? ca.makeWorldThings({
                  things,
                  style: alone,
                  look: madeLook,
                  // One art family (when on): the world's kinds and the game's pieces in its style.
                  ...(ONE_FAMILY && {
                    pieces: pieces ?? [],
                    limit: ca.WORLD_KINDS[maker],
                    family: true,
                    sheet: true,
                  }),
                  log: (line) => console.log(`[made] ${line}`),
                  picture: image,
                  outDir: join(outDir, 'things'),
                  library: { dir: LIBRARY_DIR },
                  draw: model.openaiImage,
                  check,
                  // Each thing at its budget by size when the world makes its whole family.
                  ...(body && { bodyPlan: body }),
                  makeModel: ({ picture: p, id, outDir: dir, triangles, rig, moves }) =>
                    makeWith(maker, {
                      picture: p,
                      id,
                      outDir: dir,
                      rig,
                      moves,
                      ...(ONE_FAMILY && triangles !== undefined && { triangles }),
                    }),
                })
              : Promise.resolve([]),
            // The world's land as a model (a diorama of the picture): walk-around games are
            // played on it (about 30 Tripo credits, 4 Ludo); a failure leaves the flat floor.
            maker
              ? ca
                  .makeLand({
                    picture: image,
                    style: alone,
                    check,
                    outDir: join(outDir, 'land'),
                    draw: model.openaiImage,
                    makeModel: async ({ picture: p, id, outDir: dir }) => {
                      const m = await makeWith(maker, {
                        picture: p,
                        id,
                        outDir: dir,
                        rig: false,
                        combine: ca.shrinkLand,
                      });
                      console.log(`[made] made the land: ${m.credits} credits, ${m.seconds} s`);
                      return m.file;
                    },
                  })
                  .catch((error: unknown) => {
                    console.log(`[made] the land wasn't made: ${String(error)}`);
                    return undefined;
                  })
              : Promise.resolve(undefined),
          ]);
          console.log(
            `[made] drew a world's look; things: ${made.map((t) => `${t.name} (${t.from})`).join(', ')}`,
          );
          // The game's look: the picture's kind of light and its colors from the pixels.
          const colors = await ca.pictureColors(image);
          const look = ca.lookFromPicture(
            {
              light: (light ?? 'day') as LookFromPicture['light'],
              glowing: glowing ?? [],
            },
            colors,
          );
          return {
            art: { ...art, ...(land && { land }), look },
            things: made.map((t) => ({
              name: t.name,
              ...(t.file && { file: t.file }),
              ...(t.motion && { motion: t.motion }),
              ...(!things.some((k) => k.name === t.name) && { piece: true }),
              ...(things.find((k) => k.name === t.name)?.size && {
                size: things.find((k) => k.name === t.name)!.size,
              }),
            })),
          };
        },
      }),
    ...(maker && {
      async makeModel({
        picture,
        outDir,
        description,
      }: {
        picture: string;
        outDir: string;
        description: string;
      }) {
        const ca = await coderAgent();
        const body = await bodyPlanFor(maker, env);
        return ca.makeMoving(
          { name: plainName(description), description, role: 'hero' },
          { picture: readFileSync(picture), id: 'hero', outDir },
          {
            ...(body && { bodyPlan: body }),
            async makeModel(input) {
              const made = await makeWith(maker, input);
              console.log(`[made] made a character: ${made.credits} credits, ${made.seconds} s`);
              return made;
            },
          },
          (line) => console.log(`[made] ${line}`),
        );
      },
      // The made hero joins the shared library once it passes the pieces' check.
      checkPiece: async (picture: Buffer, idea: CoderAgentModule.PieceIdea) =>
        (await pieceCheck(env, wanted?.alone))(picture, idea),
    }),
    // The game's pieces: drawn (to match the world picture when there is one) and made, or cut
    // out as sprites for a flat game.
    ...(real &&
      making && {
        async makePieces({
          pieces,
          picture,
          outDir,
          onLate,
        }: {
          pieces: GamePiece[];
          picture?: string;
          outDir: string;
          onLate?: (piece: MadeThingFile) => void;
        }) {
          const ca = await coderAgent();
          const spend = await pictureSpend();
          const body = maker && (await bodyPlanFor(maker, env));
          const asPiece = (t: CoderAgentModule.MadeThing): MadeThingFile => ({
            name: t.name,
            ...(t.file && { file: t.file }),
            piece: true,
            ...(t.rigged && { rigged: true }),
            ...(t.motion && { motion: t.motion }),
            ...(t.failed && { failed: t.failed }),
          });
          // The made path: drawn, checked for safety and lookalikes, made (rigged if it
          // moves), shared; what isn't made in time falls back and joins the library later.
          const made = await ca.makeWorldThings({
            things: [],
            pieces,
            style: alone,
            look: madeLook,
            ...(picture && { picture: readFileSync(picture) }),
            outDir,
            library: { dir: LIBRARY_DIR },
            draw: spend.draw,
            check: await pieceCheck(env, wanted?.alone),
            log: (line) => console.log(`[made] ${line}`),
            ...(body && { bodyPlan: body }),
            ...(flat && { flat }),
            makeModel: maker
              ? ({ picture: p, id, outDir: dir, triangles, rig, moves }) =>
                  makeWith(maker, {
                    picture: p,
                    id,
                    outDir: dir,
                    rig,
                    moves,
                    ...(triangles !== undefined && { triangles }),
                  })
              : ca.makeSprite,
            ...(onLate && { onLate: (t: CoderAgentModule.MadeThing) => onLate(asPiece(t)) }),
          });
          return made.map(asPiece);
        },
      }),
  };
}

/**
 * OpenAI drawing and the picture checks with each call's cost written to the spend log (as
 * "pictures"), so the month's spend counts every picture, world look and piece drawn.
 */
async function pictureSpend() {
  const model = await import('@sparkplay/model');
  const record = (usd: number) => recordSpendLater(getDb, 'pictures', usd);
  return {
    draw: spendingDraw(
      model.openaiImage,
      record,
      model.costOf,
      (_prompt, options) => options?.model ?? model.OPENAI_IMAGE_MODEL,
    ),
    client: (client: ModelClient) => spendingClient(client, record, model.costOf),
  };
}

/** Things worlds have made, shared by every world (see `WorldLibrary`). */
export const LIBRARY_DIR = process.env.SPARKPLAY_LIBRARY_DIR ?? join(APP_DIR, '.data', 'library');

/**
 * The made path's safety and lookalike check on each drawn piece (`checkPiecePicture`): Claude
 * when a Claude key is set, else OpenAI's mid model, its cost in the spend log. With `style`
 * (the look the kid picked) it also refuses a picture in another look.
 */
async function pieceCheck(
  env: Record<string, string | undefined>,
  style?: string,
): Promise<CoderAgentModule.PathMakers['check']> {
  const pixel = await import('@sparkplay/pixel');
  const checker = (await pictureSpend()).client(await lookReader(env));
  return (picture, idea) =>
    pixel.checkPiecePicture(checker, picture.toString('base64'), idea.name, style);
}

/**
 * Whether a creature's body can be rigged, asked from its picture before Ludo is paid for a rig
 * (it only animates human shapes; `readBodyPlan`). Tripo rigs animals too, so it isn't asked.
 */
async function bodyPlanFor(
  maker: Maker,
  env: Record<string, string | undefined>,
): Promise<CoderAgentModule.PathMakers['bodyPlan']> {
  if (maker !== 'ludo') return undefined;
  const { readBodyPlan } = await coderAgent();
  const reader = (await pictureSpend()).client(await lookReader(env));
  return (picture, idea) => readBodyPlan(reader, picture, idea.name);
}

/** The model that reads a world's picture: Claude when a Claude key is set, else OpenAI's. */
async function lookReader(env: Record<string, string | undefined>) {
  const model = await import('@sparkplay/model');
  return env.SPARKPLAY_ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY
    ? new model.AnthropicModelClient()
    : new model.OpenAIModelClient('gpt-6.1-terra');
}

/** Free pictures for development and tests: the hero cards' and ready worlds' pictures. */
function devPictures(input: DrawInput) {
  const cards =
    input.kind === 'hero'
      ? [
          'kenney-cube-pets--animal-fox.png',
          'kenney-cube-pets--animal-bunny.png',
          'generated--mermaid.png',
        ]
      : ['world--reef.jpg', 'world--sky.jpg', 'world--forest.jpg'];
  mkdirSync(input.outDir, { recursive: true });
  return Promise.resolve(
    cards.slice(0, input.count).map((card, i) => {
      const file = `${input.kind}-${input.round}-${i + 1}${card.slice(card.lastIndexOf('.'))}`;
      copyFileSync(join(APP_DIR, 'public', 'cards', card), join(input.outDir, file));
      return { id: `${input.kind}-${input.round}-${i + 1}`, url: `${input.urlPrefix}/${file}` };
    }),
  );
}
