/**
 * The made path (ROADMAP "Build for anything a kid asks", package D5): how a piece the library
 * lacks is made, whatever the kid named (a hero, a friend, a danger, a thing to collect, a
 * world's thing). Each piece goes through the same steps:
 *
 * 1. **Draw** it alone (to match the kid's world picture when there is one).
 * 2. **Check** the picture: safe for a child, and not a lookalike of a famous character, toy,
 *    mascot or brand. A picture that fails is drawn once more; if that fails too the piece isn't
 *    made (and never joins the library). A check that can't answer counts as a failure. The same
 *    check asks whether the picture is in the look the kid picked (Cartoon, Toys and clay,
 *    Blocks): the model keeps the picture's look, so one drawn in another look is drawn again,
 *    asking harder, and never made.
 * 3. **Make** the model with the 3D maker (Ludo or Tripo). One that moves (a friend, a pet, a
 *    danger that walks; `pieceMoves`) is **rigged and animated** if its body can be: with Ludo
 *    only a human shape (`bodyPlan`, asked first). Any other body, or one whose rig fails, keeps
 *    its model and is **moved in code** (its `motion`: hop, bob, slither or roll). A model that was
 *    paid for is never dropped.
 * 4. **Share** it: a made piece that passed the check joins the shared library (`WorldLibrary`),
 *    so the next kid who names it in a game with the same look gets it for free. The build then puts it in the game's asset
 *    slot that names it (`madeModelFits`).
 *
 * The shared library and the model packs are a shortcut before the path and the fallback after
 * it, never the plan. Every failure falls back cleanly (the packs' nearest model, else a
 * stand-in shape) and says which step failed. A deadline bounds the whole path so a build never
 * waits forever: a piece still being made then is built without, and still joins the library
 * when it finishes (`onLate`), so the next build of this game, and the next kid, get it.
 *
 * The steps are passed in (`PathMakers`), so tests and free runs use the fake makers
 * (`fakeMakers`) and the app passes the real drawing, check and 3D maker.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { HOUSE_LOOK, type Motion } from '@sparkplay/spec';
import { guessMotion, type BodyPlan } from './body-plan.js';
import { wordsOf } from './models.js';

/** What a piece is in the game; the moving ones are rigged and animated. */
export const PIECE_ROLES = [
  'hero',
  'friend',
  'pet',
  'helper',
  'enemy',
  'hazard',
  'collectible',
  'power-up',
  'goal',
  'scenery',
] as const;
export type PieceRole = (typeof PIECE_ROLES)[number];

/** Pieces that walk, follow or chase: animated with a rig, or moved in code. */
export const MOVING_ROLES: ReadonlySet<PieceRole> = new Set([
  'hero',
  'friend',
  'pet',
  'helper',
  'enemy',
]);

/** A piece a kid named, as the made path takes it. */
export interface PieceIdea {
  /** A short name ("grumpy snowman"): what the build and the library know it by. */
  name: string;
  /** What it looks like or is in the game ("a danger in the game"). */
  description: string;
  role?: PieceRole;
  /** Whether it moves (rigged, or moved in code); by default from its role. */
  moves?: boolean;
}

/** Whether a piece moves (a friend, a pet, a walking danger): rigged, or moved in code. */
export function pieceMoves(idea: Pick<PieceIdea, 'role' | 'moves'>): boolean {
  return idea.moves ?? (idea.role !== undefined && MOVING_ROLES.has(idea.role));
}

/** The check's answer on one picture: safe, no lookalike, and in the game's look. */
export interface PictureVerdict {
  ok: boolean;
  reason: string;
  /** Not ok only because it isn't in the game's look: worth drawing again, asking harder. */
  offLook?: boolean;
}

/** The made path's steps, passed in: the real ones in the app, `fakeMakers` in tests. */
export interface PathMakers {
  /** Draws the piece alone (a PNG); `offLook`: the last drawing wasn't in the game's look. */
  draw: (idea: PieceIdea, id: string, offLook?: boolean) => Promise<Buffer>;
  /**
   * Is the picture safe for a child, no lookalike of a famous character or brand, and in the
   * look the kid picked?
   */
  check: (picture: Buffer, idea: PieceIdea) => Promise<PictureVerdict>;
  /**
   * How a moving piece's body can be animated (`readBodyPlan`), asked before a rig is paid for.
   * Left out when the maker rigs any body (Tripo): then every moving piece is rigged. When it
   * can't answer, the piece isn't rigged.
   */
  bodyPlan?: (picture: Buffer, idea: PieceIdea) => Promise<BodyPlan>;
  /**
   * Makes the model, rigged and animated when `rig` (`moves`: it's a creature, rigged or not).
   * If only the rig or an animation fails, it still gives the model, with `rigged` false.
   */
  makeModel: (input: {
    picture: Buffer;
    id: string;
    outDir: string;
    /** Its budget; the maker's own for a character by default. */
    triangles?: number;
    rig: boolean;
    moves: boolean;
  }) => Promise<MadeFile>;
}

/** A finished model: its GLB, and whether it has a rig with animations. */
export interface MadeFile {
  file: string;
  rigged: boolean;
}

/** A model made for a piece: how it moves is a rig, a motion in code, or neither (it's still). */
export interface MovingFile {
  file: string;
  rigged?: boolean;
  motion?: Motion;
}

/** The step a piece stopped at, when it wasn't made. */
export type PathStep = 'draw' | 'check' | 'look' | 'make' | 'deadline';

/** What came of one piece. */
export interface PathOutcome {
  name: string;
  /** The model (in the shared library), or undefined: the build uses the packs' or a shape. */
  file?: string;
  /** Made now, reused from the shared library, or left to the packs (or a stand-in shape). */
  from: 'made' | 'library' | 'packs';
  /** Made with a rig and animations (it moves). */
  rigged?: boolean;
  /** It moves without a rig: how the SDK moves it in code. */
  motion?: Motion;
  /** Why it wasn't made: the step and what went wrong. */
  failed?: { step: PathStep; reason: string };
}

/** How long the whole path may take by default before a build goes on without what's left. */
export const PATH_DEADLINE_MS = 6 * 60_000;

/** One job on the path: the piece, its id (its file names) and its triangle budget. */
export interface PathJob {
  idea: PieceIdea;
  id: string;
  triangles: number;
}

export interface PathContext {
  library: WorldLibrary;
  outDir: string;
  makers: PathMakers;
  /** The game's look (`lookId`), kept with each piece in the library. Default: the house style. */
  look?: string;
  log?: (line: string) => void;
}

/** Drawings a piece gets: two, or three when one wasn't in the game's look. */
export const PATH_DRAWS = 2;
export const PATH_DRAWS_OFF_LOOK = 3;

/**
 * Draws a picture until it passes its check, `PATH_DRAWS` times at most (`PATH_DRAWS_OFF_LOOK`
 * when one was only in the wrong look). Gives the picture that passed, or the step and reason
 * it stopped at.
 */
export async function drawUntilChecked(
  draw: (offLook: boolean) => Promise<Buffer>,
  check: (picture: Buffer) => Promise<PictureVerdict>,
): Promise<{ picture: Buffer } | { step: 'draw' | 'check' | 'look'; reason: unknown }> {
  let draws = PATH_DRAWS;
  let last: PictureVerdict | undefined;
  for (let tries = 0; tries < draws; tries++) {
    let picture: Buffer;
    try {
      picture = await draw(last?.offLook === true);
    } catch (error) {
      return { step: 'draw', reason: error };
    }
    try {
      last = await check(picture);
    } catch (error) {
      // A check that can't answer is a no: when unsure, flag it rather than allow it.
      return { step: 'check', reason: error };
    }
    if (last.ok) return { picture };
    if (last.offLook) draws = PATH_DRAWS_OFF_LOOK;
  }
  return {
    step: last?.offLook ? 'look' : 'check',
    reason: last?.reason || (last?.offLook ? "it isn't in the game's look" : 'the check said no'),
  };
}

/**
 * Makes the model of a piece that has its checked picture: rigged if it moves and its body can
 * be (`bodyPlan`), else with the motion the SDK moves it with. Throws only if there's no model.
 */
export async function makeMoving(
  idea: PieceIdea,
  input: { picture: Buffer; id: string; outDir: string; triangles?: number },
  makers: Pick<PathMakers, 'bodyPlan' | 'makeModel'>,
  log?: (line: string) => void,
): Promise<MovingFile> {
  const moves = pieceMoves(idea);
  let body: BodyPlan = { human: moves, motion: guessMotion(idea.name) };
  if (moves && makers.bodyPlan) {
    try {
      body = await makers.bodyPlan(input.picture, idea);
    } catch (error) {
      body = { ...body, human: false };
      log?.(`${idea.name}: couldn't tell its body, so it isn't rigged (${String(error)})`);
    }
  }
  const made = await makers.makeModel({ ...input, rig: moves && body.human, moves });
  if (!existsSync(made.file)) throw new Error(`the maker gave no model (${made.file})`);
  if (!moves) return { file: made.file };
  return made.rigged ? { file: made.file, rigged: true } : { file: made.file, motion: body.motion };
}

/**
 * One piece through the path: draw, check (drawn again if the check fails), make (rigged or moved
 * in code if it moves), then into the shared library. Never throws: a failure is an outcome naming its step.
 */
export async function makeOnePiece(job: PathJob, context: PathContext): Promise<PathOutcome> {
  const { idea, id } = job;
  const failed = (step: PathStep, reason: unknown): PathOutcome => {
    const text = reason instanceof Error ? reason.message : String(reason);
    context.log?.(`${idea.name} wasn't made (${step}): ${text}`);
    return { name: idea.name, from: 'packs', failed: { step, reason: text.slice(0, 300) } };
  };
  const checked = await drawUntilChecked(
    (offLook) => context.makers.draw(idea, id, offLook),
    (drawn) => context.makers.check(drawn, idea),
  );
  if (!('picture' in checked)) return failed(checked.step, checked.reason);
  const { picture } = checked;
  mkdirSync(context.outDir, { recursive: true });
  // The checked picture stays beside the model, for review.
  writeFileSync(join(context.outDir, `${id}.png`), picture);
  let made: MovingFile;
  try {
    made = await makeMoving(
      idea,
      { picture, id, outDir: context.outDir, triangles: job.triangles },
      context.makers,
      context.log,
    );
  } catch (error) {
    return failed('make', error);
  }
  const how = {
    ...(made.rigged && { rigged: true }),
    ...(made.motion && { motion: made.motion }),
  };
  context.log?.(
    `made ${idea.name}${how.rigged ? ' (rigged)' : how.motion ? ` (moves in code: ${how.motion})` : ''}`,
  );
  return {
    name: idea.name,
    file: addToLibrary(context.library, idea, made, context.look),
    from: 'made',
    ...how,
  };
}

/** A promise's value, or `undefined` once `until` (a time from `Date.now()`) has passed. */
export async function beforeDeadline<T>(
  promise: Promise<T>,
  until: number,
): Promise<{ value: T } | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), Math.max(0, until - Date.now()));
  });
  try {
    return await Promise.race([promise.then((value) => ({ value })), late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Many pieces through the path, a few at a time, all within one deadline (`deadlineMs` from
 * now, `PATH_DEADLINE_MS` by default). A piece not started by then isn't started; one still
 * being made falls back for now (`failed.step` is `deadline`) and keeps going: when it finishes
 * it joins the shared library and `onLate` gets its outcome.
 */
export async function makePiecesInTime(
  jobs: readonly PathJob[],
  context: PathContext & {
    atOnce?: number;
    deadlineMs?: number;
    onLate?: (outcome: PathOutcome) => void;
  },
): Promise<PathOutcome[]> {
  const until = Date.now() + (context.deadlineMs ?? PATH_DEADLINE_MS);
  const outcomes: PathOutcome[] = new Array<PathOutcome>(jobs.length);
  const late = (name: string): PathOutcome => ({
    name,
    from: 'packs',
    failed: { step: 'deadline', reason: 'still being made when the build needed it' },
  });
  let next = 0;
  // Once one piece ran out of time, none is started (a timer can fire a moment early).
  let expired = false;
  await Promise.all(
    Array.from({ length: Math.min(context.atOnce ?? 6, jobs.length) }, async () => {
      while (next < jobs.length) {
        const i = next++;
        const job = jobs[i]!;
        if (expired || Date.now() >= until) {
          outcomes[i] = late(job.idea.name);
          continue;
        }
        const work = makeOnePiece(job, context);
        const done = await beforeDeadline(work, until);
        if (done) outcomes[i] = done.value;
        else {
          expired = true;
          outcomes[i] = late(job.idea.name);
          context.log?.(`${job.idea.name} is still being made: the build goes on without it`);
          void work.then((outcome) => context.onLate?.(outcome));
        }
      }
    }),
  );
  return outcomes;
}

/**
 * Things made for any game, shared by every game: `<dir>/index.json` lists each with its words
 * (and whether it's rigged), and `<dir>/<id>.glb` is its model (`<id>.png` for a flat game's
 * `sprite`, which only flat games use). Only pieces that passed the
 * safety and lookalike check are added. A later game with the same look (`lookId`) naming a
 * thing with the same words reuses it; a game with another look gets its own.
 */
export interface WorldLibrary {
  dir: string;
}

interface LibraryEntry {
  id: string;
  name: string;
  words: string[];
  /** Made with a rig and animations (it moves). */
  rigged?: boolean;
  /** It moves without a rig: how the SDK moves it in code. */
  motion?: Motion;
  /** The look it was made in (`lookId`); missing means the house style (or not known). */
  look?: string;
  /** A flat game's piece: a picture cut out (`makeSprite`), not a model. */
  sprite?: boolean;
}

/** A library piece's file: its model, or its picture for a `sprite`. */
export const libraryFile = (library: WorldLibrary, entry: { id: string; sprite?: boolean }) =>
  join(library.dir, `${entry.id}.${entry.sprite ? 'png' : 'glb'}`);

/** Whether a library piece was made in this look. */
export const inLook = (entry: { look?: string }, look: string = HOUSE_LOOK): boolean =>
  (entry.look ?? HOUSE_LOOK) === look;

export function readLibraryIndex(library: WorldLibrary): LibraryEntry[] {
  const file = join(library.dir, 'index.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as LibraryEntry[]) : [];
}

/**
 * The library's model for a piece, if one was made with the same name in the same look, and how it
 * moves. A piece that moves needs one that does, rigged or in code (a still model of it is made
 * again). With `flat`, only a sprite serves (it needs no rig or motion); otherwise only a model.
 */
export function fromWorldLibrary(
  library: WorldLibrary,
  thing: Pick<PieceIdea, 'name' | 'role' | 'moves'>,
  look?: string,
  flat = false,
): MovingFile | undefined {
  const words = wordsOf(thing.name).join(' ');
  const moves = !flat && pieceMoves(thing);
  const entries = readLibraryIndex(library).filter(
    (e) =>
      (e.sprite ?? false) === flat &&
      e.words.join(' ') === words &&
      (!moves || e.rigged || e.motion) &&
      inLook(e, look),
  );
  // A rigged one first: it can stand still too.
  const entry = entries.find((e) => e.rigged) ?? entries[0];
  const file = entry && libraryFile(library, entry);
  if (!file || !existsSync(file)) return undefined;
  if (!moves) return { file };
  return entry.rigged ? { file, rigged: true } : { file, motion: entry.motion! };
}

/** Copies a made model into the shared library and lists it; returns its library file. */
export function addToLibrary(
  library: WorldLibrary,
  thing: Pick<PieceIdea, 'name'>,
  made: MovingFile,
  look: string = HOUSE_LOOK,
): string {
  const index = readLibraryIndex(library);
  const id = `${wordsOf(thing.name).join('-') || 'thing'}-${index.length + 1}`;
  mkdirSync(library.dir, { recursive: true });
  const sprite = extname(made.file) === '.png';
  const to = libraryFile(library, { id, sprite });
  writeFileSync(to, readFileSync(made.file));
  const entry: LibraryEntry = {
    id,
    name: thing.name,
    words: wordsOf(thing.name),
    ...(made.rigged && { rigged: true }),
    ...(made.motion && { motion: made.motion }),
    ...(look !== HOUSE_LOOK && { look }),
    ...(sprite && { sprite }),
  };
  writeFileSync(join(library.dir, 'index.json'), `${JSON.stringify([...index, entry], null, 2)}\n`);
  return to;
}

/**
 * Shares a model made outside the path (the "Make my own" hero, made from the picture the kid
 * picked) once its picture passes the same safety and lookalike check as every piece: it then
 * joins the shared library (with its rig or its motion), so the next kid who names it gets it. A
 * picture that fails the check, or a check that can't answer, keeps the model out (this game
 * still uses it). Never throws.
 */
export async function shareChecked(input: {
  library: WorldLibrary;
  idea: PieceIdea;
  picture: Buffer;
  made: MovingFile;
  check: PathMakers['check'];
  /** The look it was made in (`lookId`). */
  look?: string;
}): Promise<{ shared?: string; refused?: string }> {
  const { library, idea, made } = input;
  if (!wordsOf(idea.name).length) return { refused: 'it has no name to be found by' };
  if (!existsSync(made.file)) return { refused: `no model (${made.file})` };
  try {
    const verdict = await input.check(input.picture, idea);
    if (!verdict.ok) return { refused: verdict.reason || 'the check said no' };
  } catch (error) {
    // A check that can't answer is a no: when unsure, flag it rather than allow it.
    return { refused: error instanceof Error ? error.message : String(error) };
  }
  return { shared: addToLibrary(library, idea, made, input.look) };
}

/** A 1x1 PNG: the fake makers' picture. */
const FAKE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/**
 * Free stand-ins for the path's steps, for tests and free runs: the picture is a tiny PNG, the
 * check passes unless the name has a word in `refuse` (or `offLook` says that drawing of it is in
 * the wrong look), and the model is a small file, or, for a
 * piece that moves, a copy of `riggedModel` when given (a real rigged and animated GLB, such as
 * a committed generated model, so a game built with it plays its animations; `stillModel` is the
 * same for a piece that isn't rigged). `bodies` answers the body question for the pieces it names
 * (any other is human-shaped), and a rig asked for in `failRig` fails after the model is made, as
 * Ludo's does. Each step can be made to fail (`fail`) or take a while (`delayMs`); `calls` counts
 * what ran.
 */
export function fakeMakers(
  options: {
    refuse?: readonly string[];
    /** Whether a piece's drawing (1 for its first) is in the wrong look. */
    offLook?: (idea: string, drawing: number) => boolean;
    /** A rigged, animated GLB the fake 3D maker gives for a piece that moves. */
    riggedModel?: string;
    /** A GLB it gives for a piece that stands still. */
    stillModel?: string;
    bodies?: Readonly<Record<string, BodyPlan>>;
    failRig?: (idea: string) => boolean;
    fail?: Partial<Record<'draw' | 'check' | 'make', (idea: string) => boolean>>;
    delayMs?: (idea: string) => number;
  } = {},
): Required<PathMakers> & {
  calls: {
    draw: string[];
    check: string[];
    body: string[];
    make: { name: string; rig: boolean }[];
  };
} {
  const calls = {
    draw: [] as string[],
    check: [] as string[],
    body: [] as string[],
    make: [] as { name: string; rig: boolean }[],
  };
  const names = new Map<string, string>();
  const wait = (name: string) =>
    new Promise((resolve) => setTimeout(resolve, options.delayMs?.(name) ?? 0));
  return {
    calls,
    draw(idea, id) {
      calls.draw.push(idea.name);
      names.set(id, idea.name);
      if (options.fail?.draw?.(idea.name))
        return Promise.reject(new Error('the picture service said no'));
      return Promise.resolve(FAKE_PNG);
    },
    check(_picture, idea) {
      calls.check.push(idea.name);
      if (options.fail?.check?.(idea.name))
        return Promise.reject(new Error('the check did not answer'));
      const words = wordsOf(idea.name);
      const refused = (options.refuse ?? []).find((w) => words.includes(w));
      const drawing = calls.draw.filter((n) => n === idea.name).length;
      if (!refused && options.offLook?.(idea.name, drawing))
        return Promise.resolve({ ok: false, offLook: true, reason: 'drawn in another look' });
      return Promise.resolve(
        refused
          ? { ok: false, reason: `looks like a famous character (${refused})` }
          : { ok: true, reason: '' },
      );
    },
    bodyPlan(_picture, idea) {
      calls.body.push(idea.name);
      return Promise.resolve(options.bodies?.[idea.name] ?? { human: true, motion: 'hop' });
    },
    async makeModel({ id, outDir, rig }) {
      const name = names.get(id) ?? id;
      calls.make.push({ name, rig });
      await wait(name);
      if (options.fail?.make?.(name)) throw new Error('the 3D maker failed');
      mkdirSync(outDir, { recursive: true });
      const file = join(outDir, `${id}.glb`);
      const rigged = rig && !options.failRig?.(name);
      const model = rigged ? options.riggedModel : options.stillModel;
      if (model) copyFileSync(model, file);
      else writeFileSync(file, `glTF fake ${name}${rigged ? ' rigged' : ''}`);
      return { file, rigged };
    },
  };
}
