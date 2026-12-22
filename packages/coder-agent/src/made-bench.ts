/**
 * The made benchmark's runner (`pnpm bench:made`, roadmap D5): kid ideas with nothing in the
 * library (`benchmark/made/ideas.json`) through the made path with the real pictures, the real
 * piece check and Ludo, each idea in one of the four looks a kid can pick. It measures D5's
 * done-when: every piece made, none a placeholder.
 *
 * - **3D looks** (Cartoon, Toys and clay, Blocks): every piece is drawn, checked and made
 *   (`makeOnePiece`), starting from an empty library so nothing is reused.
 * - **Flat**: nothing 3D is made, as in the app. Every piece is drawn and checked, and the hero's
 *   picture is cut out as the player's sprite. No Ludo credits.
 *
 * Then the idea's pieces stand in one small game (no coder, no model call), and its frame shows
 * how each is really drawn. Money is bounded by three caps of the run's own (Ludo credits, OpenAI
 * dollars, Claude dollars; `Budget`): a call that could go over a cap isn't made, and a piece the
 * credits don't cover isn't even drawn. The report is written again after every idea, so what
 * was paid for is kept if a run stops.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  costOf,
  FakeModelClient,
  OPENAI_IMAGE_MODEL,
  type ModelClient,
  type openaiImage,
} from '@sparkplay/model';
import { openGame } from '@sparkplay/qa';
import { loadManifest } from '@sparkplay/sdk/headless';
import {
  ART_STYLES,
  pieceStyle,
  styleView,
  type ArtStyleId,
  type GameManifest,
  type Motion,
} from '@sparkplay/spec';
import sharp from 'sharp';
import { FATAL_ERROR } from './bench.js';
import { BODY_PLAN_SYSTEM, readBodyPlan } from './body-plan.js';
import type { MadeCharacter, MakeCharacterOptions } from './characters.js';
import { cutOutSprite } from './hero-sprite.js';
import { ludoCredits } from './ludo.js';
import {
  drawUntilChecked,
  fakeMakers,
  makeOnePiece,
  PATH_DEADLINE_MS,
  pieceMoves,
  type PathMakers,
  type PathStep,
  type PictureVerdict,
  type PieceIdea,
  type PieceRole,
} from './made-path.js';
import { repoRoot } from './manual.js';
import { MADE_PACK, MODEL_KINDS, wordsOf, type MadeModel } from './models.js';
import { IN_LOOK_AGAIN, piecePrompt, THING_TRIANGLES } from './world-look.js';
import { writeGame } from './writer.js';

/** A kid's idea and its pieces, as in `benchmark/made/ideas.json`. */
export interface MadeIdea {
  id: string;
  idea: string;
  pieces: PieceIdea[];
}

/**
 * The looks in the order the ideas take them (the first idea is Cartoon, the second Flat, ...).
 * Flat is second so that the first five ideas cover every look and fit 150 Ludo credits.
 */
export const BENCH_LOOKS: readonly ArtStyleId[] = ['cartoon', 'flat', 'toy', 'blocky'];

export type BenchIdea = MadeIdea & { look: ArtStyleId };

/** The benchmark's ideas, each with its look (by its place in the list, so it never changes). */
export function loadMadeIdeas(
  file = join(repoRoot, 'benchmark', 'made', 'ideas.json'),
): BenchIdea[] {
  return (JSON.parse(readFileSync(file, 'utf8')) as MadeIdea[]).map((idea, i) => ({
    ...idea,
    look: BENCH_LOOKS[i % BENCH_LOOKS.length]!,
  }));
}

export interface BenchCaps {
  credits: number;
  openaiUsd: number;
  claudeUsd: number;
  /** A cap on OpenAI and Claude together (`SPARKPLAY_SPEND_CAP_USD`). */
  totalUsd?: number;
}

export const DEFAULT_CAPS = { credits: 150, openaiUsd: 3, claudeUsd: 2 } as const;
export const DEFAULT_LIMIT = 5;

/** The command's options, checked: a cap that isn't a positive number stops the run. */
export function parseMadeBenchOptions(
  values: {
    limit?: string;
    'max-credits'?: string;
    'max-openai-usd'?: string;
    'max-claude-usd'?: string;
  },
  totalUsd?: number,
): { limit: number; caps: BenchCaps } {
  const amount = (name: keyof typeof values, fallback: number, whole = false) => {
    const text = values[name];
    if (text === undefined) return fallback;
    const n = Number(text);
    if (!text.trim() || !Number.isFinite(n) || n <= 0 || (whole && !Number.isInteger(n)))
      throw new Error(`--${name}: "${text}" isn't ${whole ? 'a whole number' : 'an amount'}.`);
    return n;
  };
  return {
    limit: amount('limit', DEFAULT_LIMIT, true),
    caps: {
      credits: amount('max-credits', DEFAULT_CAPS.credits),
      openaiUsd: amount('max-openai-usd', DEFAULT_CAPS.openaiUsd),
      claudeUsd: amount('max-claude-usd', DEFAULT_CAPS.claudeUsd),
      ...(totalUsd !== undefined && { totalUsd }),
    },
  };
}

const flatLook = (look: ArtStyleId) => styleView(look) === '2d';

/** What a run would make at most, before it starts. */
export function madeBenchPlan(ideas: readonly BenchIdea[]): { pieces: number; credits: number } {
  const pieces = ideas.flatMap((i) => i.pieces.map((p) => ({ flat: flatLook(i.look), piece: p })));
  return {
    pieces: pieces.length,
    credits: pieces.reduce((n, p) => n + (p.flat ? 0 : ludoCredits(pieceMoves(p.piece))), 0),
  };
}

/** Thrown instead of spending once a cap doesn't cover it. */
export class CapReachedError extends Error {
  constructor(what: string, cap: number) {
    super(`The run's cap on ${what} (${cap}) is reached.`);
    this.name = 'CapReachedError';
  }
}

/**
 * What a run may spend of one thing. The most a call can cost is held before it's made, so calls
 * at the same time can't go over the cap together; `settle` then counts what it did cost.
 */
export class Budget {
  spent = 0;
  private held = 0;
  constructor(
    readonly what: string,
    readonly cap: number,
    /** A cap shared with other budgets. */
    private readonly shared?: Budget,
  ) {}

  hold(amount: number): (actual: number) => void {
    // The small slack is for adding up fractions of a dollar.
    if (this.spent + this.held + amount > this.cap + 1e-9)
      throw new CapReachedError(this.what, this.cap);
    const settleShared = this.shared?.hold(amount);
    this.held += amount;
    let settled = false;
    return (actual) => {
      if (settled) return;
      settled = true;
      this.held -= amount;
      this.spent += actual;
      settleShared?.(actual);
    };
  }

  /** Runs one paid call. One that fails counts as `atMost`: it may have been charged. */
  async pay<T>(atMost: number, call: () => Promise<T>, cost: (value: T) => number): Promise<T> {
    const settle = this.hold(atMost);
    try {
      const value = await call();
      settle(cost(value));
      return value;
    } catch (error) {
      settle(atMost);
      throw error;
    }
  }
}

/** Held for one picture (about $0.045) and one check of it (under a cent), in dollars. */
const PICTURE_USD = 0.06;
const CHECK_USD = 0.03;

/** The run's paid steps, passed in: the real ones from the command, `fakeBenchSteps` in tests. */
export interface BenchSteps {
  draw: (prompt: string) => ReturnType<typeof openaiImage>;
  /** The model that checks pictures. */
  checker: ModelClient;
  /** Whose bill the checker is on. */
  checkerOn: 'claude' | 'openai';
  /** The piece check (`checkPiecePicture` in `@sparkplay/pixel`). */
  check: (model: ModelClient, png: string, name: string, style: string) => Promise<PictureVerdict>;
  /** The 3D maker (`makeLudoModel`). */
  makeModel: (options: MakeCharacterOptions) => Promise<MadeCharacter>;
}

/**
 * How a piece ended: `made` into a model, its picture used as the flat game's `sprite`, only
 * `drawn` (the rest of a flat game: the app makes nothing from it), `failed`, or `skipped`
 * because a cap was reached.
 */
export type PieceEnd = 'made' | 'sprite' | 'drawn' | 'failed' | 'skipped';

export interface PieceResult {
  name: string;
  role?: PieceRole;
  end: PieceEnd;
  rigged?: boolean;
  /** Made without a rig: how the SDK moves it in code. */
  motion?: Motion;
  /** The step it stopped at and why (`failed` and `skipped`). */
  failed?: { step: PathStep | 'sprite' | 'cap'; reason: string };
  /** The check's answer on each drawing, in order; the picture shown is the last drawing. */
  checks: PictureVerdict[];
  picture?: string;
  credits: number;
  openaiUsd: number;
  claudeUsd: number;
  seconds: number;
  /** What the game's frame draws for it. */
  drawnAs?: 'made' | 'library model' | 'shape';
}

export interface IdeaResultMade {
  id: string;
  idea: string;
  look: ArtStyleId;
  pieces: PieceResult[];
  frame?: string;
  frameError?: string;
}

export interface MadeBenchRun {
  date: string;
  /** Made with the free stand-ins: says nothing about the real path. */
  fake?: boolean;
  caps: BenchCaps;
  spent: { credits: number; openaiUsd: number; claudeUsd: number };
  /** Ludo's own count of the credits used (its balance before and after). */
  ludoCharged?: number;
  /** Why the run ended before its last idea. */
  stopped?: string;
  ideas: IdeaResultMade[];
}

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

interface Money {
  credits: Budget;
  openai: Budget;
  claude: Budget;
}

/** One piece: drawn, checked and made, with what each step cost. Never throws. */
async function runPiece(
  idea: PieceIdea,
  look: ArtStyleId,
  options: { steps: BenchSteps; money: Money; workDir: string; libraryDir: string },
): Promise<{ result: PieceResult; drawing?: Buffer; file?: string }> {
  const { steps, money } = options;
  const start = Date.now();
  const id = slug(idea.name);
  const style = pieceStyle(look);
  const rig = pieceMoves(idea);
  const result: PieceResult = {
    name: idea.name,
    ...(idea.role && { role: idea.role }),
    end: 'failed',
    checks: [],
    credits: 0,
    openaiUsd: 0,
    claudeUsd: 0,
    seconds: 0,
  };
  let drawing: Buffer | undefined;
  let file: string | undefined;
  let capped: string | undefined;
  /** Notes a cap that stopped a step, which the path itself reports as that step failing. */
  const noteCap = async <T>(call: () => Promise<T>): Promise<T> => {
    try {
      return await call();
    } catch (error) {
      if (error instanceof CapReachedError) capped = error.message;
      throw error;
    }
  };
  /** Pays for a call from a dollar budget, and counts it on this piece. */
  const pay = <T>(
    on: 'openai' | 'claude',
    atMost: number,
    call: () => Promise<T>,
    cost: (value: T) => number,
  ) =>
    noteCap(async () => {
      let counted = atMost;
      let called = false;
      try {
        return await money[on].pay(
          atMost,
          () => {
            called = true;
            return call();
          },
          (value) => (counted = cost(value)),
        );
      } finally {
        if (called) result[`${on}Usd`] += counted;
      }
    });
  const checker: ModelClient = {
    generate: (request) =>
      pay(
        steps.checkerOn,
        CHECK_USD,
        () => steps.checker.generate(request),
        (r) => costOf(r.usage, r.model),
      ),
  };
  const draw = async (offLook = false) => {
    const prompt = piecePrompt(idea, false, style) + (offLook ? IN_LOOK_AGAIN : '');
    const drawn = await pay(
      'openai',
      PICTURE_USD,
      () => steps.draw(prompt),
      (p) => costOf(p.usage, OPENAI_IMAGE_MODEL),
    );
    return (drawing = Buffer.from(drawn.data, 'base64'));
  };
  const check = async (picture: Buffer) => {
    const verdict = await steps.check(checker, picture.toString('base64'), idea.name, style);
    result.checks.push(verdict);
    return verdict;
  };

  if (flatLook(look)) {
    const checked = await drawUntilChecked(draw, check);
    if (!('picture' in checked))
      result.failed = { step: checked.step, reason: say(checked.reason) };
    else if (idea.role !== 'hero') result.end = 'drawn';
    else {
      const sprite = await cutOutSprite(checked.picture).catch(() => undefined);
      if (sprite) {
        file = join(options.workDir, `${id}-sprite.png`);
        mkdirSync(options.workDir, { recursive: true });
        writeFileSync(file, sprite);
        result.end = 'sprite';
      } else
        result.failed = { step: 'sprite', reason: "the hero couldn't be cut out of its picture" };
    }
  } else {
    // The credits are held before anything is drawn: no picture is paid for that can't be made.
    let settle: ((actual: number) => void) | undefined;
    let submitted = false;
    try {
      settle = money.credits.hold(ludoCredits(rig));
    } catch (error) {
      capped = say(error);
    }
    if (settle) {
      const makers: PathMakers = {
        draw: (_idea, _id, offLook) => draw(offLook),
        check,
        bodyPlan: (picture) => readBodyPlan(checker, picture, idea.name),
        async makeModel(input) {
          submitted = true;
          const made = await steps.makeModel(input);
          result.credits = made.credits;
          return made;
        },
      };
      const outcome = await makeOnePiece(
        { idea, id, triangles: THING_TRIANGLES.piece },
        { library: { dir: options.libraryDir }, outDir: options.workDir, makers, look },
      );
      // A model that failed counts in full: Ludo may have charged for it.
      if (submitted && result.credits === 0) result.credits = ludoCredits(rig);
      settle(result.credits);
      if (outcome.file) {
        file = outcome.file;
        result.end = 'made';
        if (outcome.rigged) result.rigged = true;
        if (outcome.motion) result.motion = outcome.motion;
      } else if (outcome.failed) result.failed = outcome.failed;
    }
  }
  if (capped && !file) {
    result.end = 'skipped';
    result.failed = { step: 'cap', reason: capped };
  }
  result.seconds = Math.round((Date.now() - start) / 1000);
  return { result, ...(drawing && { drawing }), ...(file && { file }) };
}

const say = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).slice(0, 300);

/** The asset slot kind each role is drawn from. */
const SLOT_KIND: Record<PieceRole, 'hero' | 'enemy' | 'hazard' | 'collectible' | 'terrain'> = {
  hero: 'hero',
  friend: 'hero',
  pet: 'hero',
  helper: 'hero',
  enemy: 'enemy',
  hazard: 'hazard',
  collectible: 'collectible',
  'power-up': 'collectible',
  goal: 'terrain',
  scenery: 'terrain',
};
const SHAPE_COLOR = {
  hero: '#4dabf7',
  enemy: '#e03131',
  hazard: '#f76707',
  collectible: '#ffd43b',
  terrain: '#868e96',
} as const;
const SIZE: Partial<Record<PieceRole, number>> = { scenery: 130, collectible: 64, 'power-up': 64 };

/**
 * A small game with the idea's pieces standing in a row behind its hero, to see them drawn: seen
 * from behind the hero in 3D, from above when flat. An idea with no hero gets a plain one.
 */
export function lineUpGame(idea: BenchIdea): GameManifest {
  const flat = flatLook(idea.look);
  const hero = idea.pieces.find((p) => p.role === 'hero');
  const others = idea.pieces.filter((p) => p !== hero);
  const player = hero ? slug(hero.name) : 'player';
  const all = [
    { id: player, role: 'hero' as PieceRole, x: 640, y: 560 },
    ...others.map((p, i) => ({
      id: slug(p.name),
      role: p.role ?? 'scenery',
      x: 640 + (i - (others.length - 1) / 2) * 230,
      y: 240,
    })),
  ];
  const kindOf = (role: PieceRole) => SLOT_KIND[role];
  return loadManifest({
    manifestVersion: 1,
    title: `Made pieces: ${idea.id}`.slice(0, 60),
    display: {
      width: 1280,
      height: 720,
      backgroundColor: '#8ce99a',
      ...(!flat && { view: '3d', mood: 'bright' }),
    },
    assets: Object.fromEntries(
      all.map(({ id, role }) => [
        id,
        {
          kind: kindOf(role),
          placeholder: { shape: 'circle', color: SHAPE_COLOR[kindOf(role)] },
        },
      ]),
    ),
    entities: Object.fromEntries(
      all.map(({ id, role }) => {
        const size = SIZE[role] ?? 100;
        return [
          id,
          {
            asset: id,
            size: { width: size, height: size },
            behaviors: id === player ? [{ type: 'top-down', speed: 200 }] : [],
          },
        ];
      }),
    ),
    player,
    rules: { win: { type: 'just-play' } },
    scenes: [
      {
        id: 'line-up',
        spawns: all.map(({ id, x, y }) => ({ place: 'at', entity: id, x, y })),
      },
    ],
    hooks: [],
  });
}

/** Builds the idea's line-up game with what was made and takes its picture. */
export async function lineUpFrame(
  idea: BenchIdea,
  files: ReadonlyMap<string, { file: string; motion?: Motion }>,
  workDir: string,
): Promise<{ frame: Buffer; drawnAs: Record<string, NonNullable<PieceResult['drawnAs']>> }> {
  const manifest = lineUpGame(idea);
  const made = idea.pieces.flatMap((p): MadeModel[] => {
    const file = files.get(p.name);
    if (!file) return [];
    const id = `made-${slug(p.name)}`;
    const words = wordsOf(p.name);
    if (flatLook(idea.look))
      return [{ id, file: file.file, kinds: ['hero'], words, player: true, sprite: true }];
    return [
      {
        id,
        file: file.file,
        kinds: [...MODEL_KINDS],
        words,
        whole: true,
        player: p.role === 'hero',
        ...(file.motion && { motion: file.motion }),
      },
    ];
  });
  const gameId = `.bench-made-${idea.id}-${process.pid}`;
  const { dir } = writeGame(manifest, undefined, { id: gameId, made });
  try {
    const pack = JSON.parse(readFileSync(join(dir, 'src', 'asset-pack.json'), 'utf8')) as Record<
      string,
      string
    >;
    const drawnAs = Object.fromEntries(
      idea.pieces.map((p) => {
        const file = pack[slug(p.name)];
        if (!file) return [p.name, 'shape' as const];
        const own = file.startsWith('sprites/') || file.startsWith(`models/${MADE_PACK}/made-`);
        return [p.name, own ? ('made' as const) : ('library model' as const)];
      }),
    );
    const session = await openGame(
      {
        gameDir: dir,
        gameId,
        workDir: join(workDir, 'frame'),
        manifest,
        metrics: { fps: 0, bundleKb: 0 },
        budgetSeconds: 30,
      },
      undefined,
      60_000,
    );
    try {
      if (!session.started) throw new Error("the line-up game didn't start");
      // The models load after the game starts.
      await session.page.waitForLoadState('networkidle');
      await session.page.waitForTimeout(1500);
      // Drawn as a device with a GPU draws it, like QA's looks frames.
      const url = await session.page.evaluate(() =>
        (
          window as unknown as {
            __spark: { screenshot(o: { full: boolean }): Promise<string> };
          }
        ).__spark.screenshot({ full: true }),
      );
      if (session.errors.length) throw new Error(session.errors[0]);
      return { frame: Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'), drawnAs };
    } finally {
      await session.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export interface MadeBenchOptions {
  ideas: readonly BenchIdea[];
  steps: BenchSteps;
  caps: BenchCaps;
  /** Where `MADE.md` and `made/<run>/` go (`benchmark/` for a real run). */
  outRoot: string;
  /** Scratch files. */
  workDir: string;
  date?: string;
  fake?: boolean;
  /** Ludo's balance, for its own count of what the run used. */
  ludoBalance?: () => Promise<number | undefined>;
  log?: (line: string) => void;
  /** Takes an idea's game frame (`lineUpFrame`; tests that need no browser pass their own). */
  frame?: typeof lineUpFrame;
}

/** Runs the ideas one after another (each one's pieces at once, as in the app). */
export async function runMadeBench(
  options: MadeBenchOptions,
): Promise<{ run: MadeBenchRun; dir: string }> {
  const { caps, steps } = options;
  const log = options.log ?? (() => {});
  const date = options.date ?? new Date().toISOString().slice(0, 10);
  let folder = date;
  for (let n = 2; existsSync(join(options.outRoot, 'made', folder)); n++) folder = `${date}-${n}`;
  const dir = join(options.outRoot, 'made', folder);
  mkdirSync(dir, { recursive: true });
  const total =
    caps.totalUsd === undefined ? undefined : new Budget('dollars in all', caps.totalUsd);
  const money: Money = {
    credits: new Budget('Ludo credits', caps.credits),
    openai: new Budget('OpenAI dollars', caps.openaiUsd, total),
    claude: new Budget('Claude dollars', caps.claudeUsd, total),
  };
  const run: MadeBenchRun = {
    date,
    ...(options.fake && { fake: true }),
    caps,
    spent: { credits: 0, openaiUsd: 0, claudeUsd: 0 },
    ideas: [],
  };
  const save = () => {
    run.spent = {
      credits: money.credits.spent,
      openaiUsd: money.openai.spent,
      claudeUsd: money.claude.spent,
    };
    writeFileSync(join(dir, 'results.json'), `${JSON.stringify(run, null, 2)}\n`);
    writeFileSync(join(options.outRoot, 'MADE.md'), madeMarkdown(run, folder));
  };
  const jpeg = async (picture: Buffer, name: string, width: number) => {
    await sharp(picture)
      .flatten({ background: '#ffffff' })
      .resize(width, undefined, { withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toFile(join(dir, name));
    return name;
  };
  const before = await options.ludoBalance?.();
  for (const idea of options.ideas) {
    const workDir = join(options.workDir, idea.id);
    const done = await Promise.all(
      idea.pieces.map((piece) =>
        runPiece(piece, idea.look, {
          steps,
          money,
          workDir,
          // The models are kept: they were paid for.
          libraryDir: join(dir, 'library'),
        }),
      ),
    );
    const files = new Map<string, { file: string; motion?: Motion }>();
    for (const { result, drawing, file } of done) {
      if (file) files.set(result.name, { file, ...(result.motion && { motion: result.motion }) });
      if (!drawing) continue;
      const name = `${idea.id}--${slug(result.name)}.jpg`;
      const picture = await jpeg(drawing, name, 384).catch(() => undefined);
      if (picture) result.picture = picture;
    }
    const entry: IdeaResultMade = {
      id: idea.id,
      idea: idea.idea,
      look: idea.look,
      pieces: done.map((d) => d.result),
    };
    run.ideas.push(entry);
    // Saved before the frame too: nothing that was paid for waits on a browser.
    save();
    if (files.size > 0) {
      try {
        const { frame, drawnAs } = await (options.frame ?? lineUpFrame)(idea, files, workDir);
        entry.frame = await jpeg(frame, `${idea.id}.jpg`, 960);
        for (const p of entry.pieces) p.drawnAs = drawnAs[p.name]!;
      } catch (error) {
        entry.frameError = say(error);
      }
    }
    log(
      `${idea.id} (${idea.look}): ${entry.pieces.map((p) => `${p.name} ${p.end}`).join(', ')}; ${money.credits.spent} credits, $${(money.openai.spent + money.claude.spent).toFixed(2)} so far`,
    );
    // A bad key or an empty account fails every piece the same way, and the drawings cost money.
    const fatal = entry.pieces.find(
      ({ end, failed, checks }) =>
        end === 'failed' &&
        FATAL.test(failed!.reason) &&
        // (Not the check's own words about a picture.)
        !checks.some((c) => c.reason === failed!.reason),
    );
    if (fatal) run.stopped = `a service refused the run (${fatal.failed!.reason})`;
    else if (entry.pieces.every((p) => p.end === 'skipped'))
      run.stopped = entry.pieces[0]!.failed!.reason;
    save();
    if (run.stopped) break;
  }
  const after = before === undefined ? undefined : await options.ludoBalance?.();
  if (before !== undefined && after !== undefined) run.ludoCharged = before - after;
  save();
  return { run, dir };
}

/** Errors that would fail every other piece too. */
const FATAL = new RegExp(
  `${FATAL_ERROR.source}|quota|incorrect api key|not enough credits|insufficient|: 40[123]\\b`,
  'i',
);

const STEP_WORDS: Record<NonNullable<PieceResult['failed']>['step'], string> = {
  draw: 'drawing',
  check: 'the check',
  look: "the look (it wasn't drawn in the kid's look)",
  make: 'making the model',
  deadline: 'the deadline',
  sprite: 'cutting out the hero',
  cap: 'a cap',
};

/** The report: totals first, then each idea's frame and its pieces. */
export function madeMarkdown(run: MadeBenchRun, folder: string): string {
  const cell = (text: string) => text.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
  const lookName = (look: ArtStyleId) => ART_STYLES.find((s) => s.id === look)!.label;
  const image = (file: string, width: number) =>
    `<img src="made/${folder}/${file}" width="${width}">`;
  const solid = run.ideas.filter((i) => !flatLook(i.look)).flatMap((i) => i.pieces);
  const flat = run.ideas.filter((i) => flatLook(i.look)).flatMap((i) => i.pieces);
  const count = (pieces: readonly PieceResult[], ...ends: PieceEnd[]) =>
    pieces.filter((p) => ends.includes(p.end)).length;
  const shapes = solid.filter((p) => p.drawnAs === 'shape').length;
  const slow = solid.filter((p) => p.end === 'made' && p.seconds * 1000 > PATH_DEADLINE_MS).length;
  const all = [...solid, ...flat];
  const skipped = count(all, 'skipped');
  const ended = (p: PieceResult) => {
    if (p.end === 'made')
      return p.rigged ? 'made, rigged' : p.motion ? `made, moved in code (${p.motion})` : 'made';
    if (p.end === 'sprite') return "drawn, the player's sprite";
    if (p.end === 'drawn') return 'drawn (a flat game makes no model)';
    return `**${p.end}** at ${STEP_WORDS[p.failed!.step]}: ${cell(p.failed!.reason)}`;
  };
  const checked = (p: PieceResult) => {
    if (p.checks.length === 0) return '-';
    return p.checks
      .map((c) => {
        const answer = c.ok ? 'passed' : c.offLook ? 'wrong look' : 'refused';
        return c.reason && !c.ok ? `${answer}: ${cell(c.reason)}` : answer;
      })
      .map((text, i) => (p.checks.length > 1 ? `${i + 1}. ${text}` : text))
      .join('<br>');
  };
  return [
    '# Made benchmark',
    '',
    ...(run.fake
      ? ['**Made with the free stand-ins (`--fake`): it says nothing about the real path.**', '']
      : []),
    `Run on ${run.date} with \`pnpm bench:made\`: ${run.ideas.length} kid ideas with nothing in the library, each in one of the four looks. Every piece is drawn, checked (safe, no lookalike, in the kid's look) and made by Ludo; a flat game makes nothing 3D, so its pieces are only drawn and checked and its hero becomes a sprite. Each idea's frame is a small game with its pieces in a row behind the hero. See \`made/README.md\`.`,
    '',
    ...(run.stopped ? [`**Stopped early:** ${cell(run.stopped)}`, ''] : []),
    `- 3D pieces made: ${count(solid, 'made')} of ${solid.length}${slow ? ` (${slow} took longer than the ${PATH_DEADLINE_MS / 60_000} minutes a build gives them)` : ''}`,
    `- Flat pieces drawn: ${count(flat, 'sprite', 'drawn')} of ${flat.length}`,
    `- 3D pieces drawn as a placeholder shape in the frame: ${shapes}`,
    `- Failed: ${count(all, 'failed')}; skipped because a cap was reached: ${skipped}`,
    `- Ludo credits: ${run.spent.credits} of ${run.caps.credits}${run.ludoCharged === undefined ? '' : ` (Ludo's balance went down by ${run.ludoCharged})`}`,
    `- OpenAI: $${run.spent.openaiUsd.toFixed(2)} of $${run.caps.openaiUsd.toFixed(2)}; Claude: $${run.spent.claudeUsd.toFixed(2)} of $${run.caps.claudeUsd.toFixed(2)}${run.caps.totalUsd === undefined ? '' : ` ($${run.caps.totalUsd.toFixed(2)} in all)`}`,
    '',
    'A call that failed is counted at the most it could have cost.',
    '',
    ...run.ideas.flatMap((idea) => [
      `## ${idea.id}: ${lookName(idea.look)}`,
      '',
      `> ${cell(idea.idea)}`,
      '',
      idea.frame
        ? image(idea.frame, 640)
        : `(no game frame${idea.frameError ? `: ${cell(idea.frameError)}` : ': no piece was made'})`,
      '',
      '| Picture | Piece | Result | Check | In the frame | Credits | Pictures and checks | Time |',
      '| --- | --- | --- | --- | --- | --- | --- | --- |',
      ...idea.pieces.map(
        (p) =>
          `| ${p.picture ? image(p.picture, 120) : '(none)'} | **${cell(p.name)}**<br>${p.role ?? 'thing'} | ${ended(p)} | ${checked(p)} | ${p.drawnAs ?? '-'} | ${p.credits} | $${(p.openaiUsd + p.claudeUsd).toFixed(3)} | ${p.seconds} s |`,
      ),
      '',
    ]),
  ].join('\n');
}

/** Committed models the free 3D maker hands back: one rigged, one still. */
const FAKE_RIGGED = join(repoRoot, 'assets', 'generated', 'models', 'snake.glb');
const FAKE_STILL = join(repoRoot, 'assets', 'generated', 'models', 'crystal.glb');

/**
 * Free stand-ins for the paid steps (`--fake` and the tests), costing what the real ones would on
 * paper: a plain colored blob for a picture, a yes for the check unless the name has a word in
 * `refuse` (the real check's prompt and reading still run), and the fake makers' models.
 */
export function fakeBenchSteps(
  check: BenchSteps['check'],
  options: {
    refuse?: readonly string[];
    failMake?: (id: string) => boolean;
    /** Every body is one Ludo can't rig. */
    noRigs?: boolean;
  } = {},
): BenchSteps & { calls: { prompts: string[]; made: string[] } } {
  const calls = { prompts: [] as string[], made: [] as string[] };
  const makers = fakeMakers({ riggedModel: FAKE_RIGGED, stillModel: FAKE_STILL });
  return {
    calls,
    async draw(prompt) {
      calls.prompts.push(prompt);
      const hue = [...prompt].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 0);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#dddddd"/><ellipse cx="256" cy="270" rx="130" ry="180" fill="hsl(${hue},80%,40%)"/><circle cx="210" cy="200" r="22" fill="#fff"/><circle cx="302" cy="200" r="22" fill="#fff"/></svg>`;
      const png = await sharp(Buffer.from(svg)).png().toBuffer();
      return {
        data: png.toString('base64'),
        mimeType: 'image/png',
        usage: { inputTokens: 100, outputTokens: 1450, cacheReadTokens: 0, cacheWriteTokens: 0 },
      };
    },
    checker: new FakeModelClient((request) => {
      if (request.system === BODY_PLAN_SYSTEM)
        return JSON.stringify({ human: !options.noRigs, motion: 'hop' });
      const refused = options.refuse?.some((word) => request.system.includes(word));
      return JSON.stringify(
        refused
          ? { ok: false, look: true, reason: 'looks like a famous character' }
          : { ok: true, look: true, reason: '' },
      );
    }),
    checkerOn: 'claude',
    check,
    async makeModel(input) {
      calls.made.push(input.id);
      if (options.failMake?.(input.id)) throw new Error('the 3D maker failed');
      const rig = input.rig !== false;
      const made = await makers.makeModel({
        picture: input.picture,
        id: input.id,
        outDir: input.outDir,
        triangles: input.triangles ?? THING_TRIANGLES.piece,
        rig,
        moves: input.moves ?? rig,
      });
      const credits = ludoCredits(rig, { quality: input.moves ? 'hero' : 'prop' });
      return { ...made, credits, seconds: 0 };
    },
  };
}
