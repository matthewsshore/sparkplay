/**
 * A kid's games: create one, talk to Pixel about it, build a sneak peek, launch it. Every
 * function takes the kid, so a kid only ever reaches their own games.
 */
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import {
  assumptions,
  checkReadiness,
  pixelTurn,
  startConversation,
  type PixelState,
  type Readiness,
  type TextModel,
  type TurnOptions,
} from '@sparkplay/pixel';
import { validateGameSpec, type GameSpec, type GameSpecDraft } from '@sparkplay/spec';
import type { Db } from '@/db/client';
import { builds, conversations, games, kids, parents, safetyEvents, versions } from '@/db/schema';
import type { Kid } from '@/family/family';
import { requestBuild, type BuildRunner } from '@/builds/runner';
import { gameAllowance, launchAllowance, LIMITS } from './allowances';
import { measured } from '@/pixel/model';
import { alertWellbeing } from '@/safety/wellbeing-alerts';
import { recordSpend } from '@/spend/spend';
import { directorFor } from './director';
import { oneAtATime, repeatedAnswer } from './once';

export type Game = typeof games.$inferSelect;
export type Build = typeof builds.$inferSelect;
export type Version = typeof versions.$inferSelect;

export const NEW_GAME_TITLE = 'My new game';
export const MAX_MESSAGE_LENGTH = 500;
/** A kid can have this many games that aren't archived. */
export const MAX_GAMES = 50;

export async function listGames(db: Db, kid: Kid): Promise<Game[]> {
  return db
    .select()
    .from(games)
    .where(and(eq(games.kidId, kid.id), inArray(games.status, ['draft', 'sneak-peek', 'launched'])))
    .orderBy(desc(games.updatedAt));
}

export async function getGame(db: Db, kid: Kid, gameId: string): Promise<Game | undefined> {
  if (!/^[0-9a-f-]{36}$/i.test(gameId)) return undefined;
  const [game] = await db
    .select()
    .from(games)
    .where(and(eq(games.id, gameId), eq(games.kidId, kid.id)));
  return game;
}

/**
 * What a new game started from a big change brings along ("Bring these with you"): the hero,
 * the world and the sounds. They go into the new plan as the kid's own ideas.
 */
export function carriedOver(from: GameSpec): GameSpecDraft {
  const mine = <T>(value: T) => ({ value, source: 'kid' as const, locked: false });
  const { hero } = from.core;
  return {
    specVersion: 1,
    core: {
      hero: {
        role: mine(hero.role.value),
        ...(hero.name && { name: mine(hero.name.value) }),
        ...(hero.look && { look: mine(hero.look.value) }),
      },
    },
    flavor: {
      ...(from.flavor.setting && { setting: mine(from.flavor.setting.value) }),
      ...(from.flavor.artStyle && { artStyle: mine(from.flavor.artStyle.value) }),
      ...(from.flavor.music && { music: mine(from.flavor.music.value) }),
    },
    notes: [],
  };
}

/**
 * Starts a new game with Pixel's greeting (optionally carrying a launched game's hero and world).
 * `guided`: the kid makes it with picture cards first (`guided.ts`).
 */
export async function createGame(
  db: Db,
  kid: Kid,
  options: { startedFrom?: string; carry?: GameSpec; guided?: boolean } = {},
): Promise<Game> {
  const count = (await listGames(db, kid)).length;
  if (count >= MAX_GAMES) throw new Error(`You can have up to ${MAX_GAMES} games.`);
  const fresh = startConversation(kid.age);
  const state: PixelState = options.carry
    ? { ...fresh, draft: carriedOver(options.carry) }
    : { ...fresh, ...(options.guided && { guided: {} }) };
  const [game] = await db
    .insert(games)
    .values({
      kidId: kid.id,
      title: NEW_GAME_TITLE,
      ...(options.startedFrom && { startedFrom: options.startedFrom }),
    })
    .returning();
  await db
    .insert(conversations)
    .values({ gameId: game!.id, phase: 'design', state, draft: state.draft });
  return game!;
}

export interface DesignView {
  state: PixelState;
  readiness: Readiness;
  assumptions: string[];
  spec?: GameSpec;
}

/** The design conversation and where the plan stands. */
export async function getDesign(db: Db, game: Game): Promise<DesignView | undefined> {
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.gameId, game.id), eq(conversations.phase, 'design')));
  if (!conversation) return undefined;
  const state = conversation.state as PixelState;
  const readiness = checkReadiness(state.draft, state.unsupported, state.guided);
  const full = readiness.ready ? validateGameSpec(state.draft) : undefined;
  return {
    state,
    readiness,
    assumptions: assumptions(state.draft),
    ...(full?.ok && { spec: full.value }),
  };
}

export type ChatResult =
  | {
      reply: string;
      error?: undefined;
      /** The same message sent twice: nothing new. */ repeat?: boolean;
    }
  | { reply?: undefined; error: string; repeat?: undefined };

/** One message to Pixel: runs the turn, saves the conversation and logs safety events. */
export async function chat(
  db: Db,
  kid: Kid,
  game: Game,
  text: string,
  model: TextModel,
  options: TurnOptions & { promptVersion?: number } = {},
): Promise<ChatResult> {
  const message = text.trim();
  if (message === '') return { error: 'Type something to Pixel first!' };
  if (message.length > MAX_MESSAGE_LENGTH)
    return { error: `That's a lot! Can you say it in fewer words?` };
  if (game.status === 'launched')
    return { error: 'This game is launched. Ask for a change instead.' };
  return oneAtATime(game.id, async () => {
    const [conversation] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.gameId, game.id), eq(conversations.phase, 'design')));
    if (!conversation) return { error: 'This game has no conversation.' };
    const before = conversation.state as PixelState;
    // Sent twice by accident: the kid gets the answer Pixel already gave.
    const again = repeatedAnswer(before, message, conversation.updatedAt);
    if (again !== undefined) return { reply: again, repeat: true };
    const meter = measured(model);
    const result = await pixelTurn(before, message, meter.model, {
      ...(options.prompt && { prompt: options.prompt }),
    });
    await saveDesign(db, kid, game, conversation.id, before, result.state, {
      costUsd: meter.cost(),
      promptVersion: options.promptVersion ?? null,
    });
    return { reply: result.reply };
  });
}

/** Saves the design conversation's new state, the game's title and new safety events. */
export async function saveDesign(
  db: Db,
  kid: Kid,
  game: Game,
  conversationId: string,
  before: PixelState,
  after: PixelState,
  options: {
    costUsd?: number;
    promptVersion?: number | null;
    /** Who spent `costUsd` (default Pixel), for the month's spend log. */
    spentBy?: 'pixel' | 'director';
  } = {},
): Promise<void> {
  const newEvents = after.safetyEvents.slice(before.safetyEvents.length);
  const title = after.draft.flavor.title?.value;
  await db.transaction(async (tx) => {
    await tx
      .update(conversations)
      .set({
        state: after,
        draft: after.draft,
        ...(options.promptVersion !== undefined && { promptVersion: options.promptVersion }),
        ...(options.costUsd && { costUsd: sql`${conversations.costUsd} + ${options.costUsd}` }),
        updatedAt: new Date(),
      })
      .where(eq(conversations.id, conversationId));
    await recordSpend(tx, options.spentBy ?? 'pixel', options.costUsd, game.id);
    await tx
      .update(games)
      .set({ updatedAt: new Date(), ...(title && { title }) })
      .where(eq(games.id, game.id));
    if (newEvents.length > 0)
      await tx.insert(safetyEvents).values(
        newEvents.map((e) => ({
          kidId: kid.id,
          gameId: game.id,
          conversationId,
          kind: e.kind,
          detail: e.detail,
          turn: e.turn,
        })),
      );
  });
  alertWellbeing(newEvents, { kidAge: kid.age });
}

export type StartBuildResult =
  { build: Build; error?: undefined } | { build?: undefined; error: string };

/** Builds a sneak peek of the current plan (it must be ready). */
export async function startSneakPeek(
  db: Db,
  runner: BuildRunner,
  game: Game,
): Promise<StartBuildResult> {
  const design = await getDesign(db, game);
  if (!design?.spec) return { error: 'Pixel needs a bit more before it can build. Keep chatting!' };
  if ((await gameAllowance(db, game.id)).sneakPeeks.left === 0)
    return {
      error: `You've used all ${LIMITS.sneakPeeksPerGame} sneak peeks for this game. Launch it, or start a new game!`,
    };
  return requestBuild(db, runner, { gameId: game.id, kind: 'sneak-peek', spec: design.spec });
}

export type LaunchResult =
  | { build: Build; waiting?: undefined; outOfLaunches?: undefined; error?: undefined }
  | { waiting: true; build?: undefined; outOfLaunches?: undefined; error?: undefined }
  | { outOfLaunches: true; build?: undefined; waiting?: undefined; error?: undefined }
  | { error: string; build?: undefined; waiting?: undefined; outOfLaunches?: undefined };

/**
 * Builds the full game from the plan and the Game Director's design (there is no sneak peek
 * first; older games may have one). If the family approves launches, it asks the parent
 * instead (`waiting`).
 */
export async function launchGame(db: Db, runner: BuildRunner, game: Game): Promise<LaunchResult> {
  if (game.status !== 'draft' && game.status !== 'sneak-peek')
    return { error: 'This game is already built.' };
  // "Try again" after a failed build builds exactly what failed (its saved plan and design), so
  // it can't be turned away by anything that changed since.
  const last = await latestBuild(db, game);
  if (last?.kind === 'launch' && last.status === 'failed') {
    if ((await launchAllowance(db, game.kidId)).left === 0) return { outOfLaunches: true };
    return requestBuild(db, runner, {
      gameId: game.id,
      kind: 'launch',
      spec: last.spec,
      ...(last.design && { design: last.design }),
    });
  }
  const design = await getDesign(db, game);
  if (!design?.spec) return { error: 'The game plan is not ready.' };
  const director = directorFor(design.state, design.spec);
  // An older game with a sneak peek can launch without the Director.
  if (!director?.design && !director?.failed && game.status === 'draft')
    return { error: 'Let Pixel check your plan first!' };
  if ((await launchAllowance(db, game.kidId)).left === 0) return { outOfLaunches: true };
  const [family] = await db
    .select({ approveLaunches: parents.approveLaunches })
    .from(games)
    .innerJoin(kids, eq(kids.id, games.kidId))
    .innerJoin(parents, eq(parents.id, kids.parentId))
    .where(eq(games.id, game.id));
  if (family?.approveLaunches) {
    await db.update(games).set({ launchRequestedAt: new Date() }).where(eq(games.id, game.id));
    return { waiting: true };
  }
  return requestBuild(db, runner, {
    gameId: game.id,
    kind: 'launch',
    spec: design.spec,
    ...(director?.design && { design: director.design }),
  });
}

/** The game's latest build (to show progress or what went wrong). */
export async function latestBuild(db: Db, game: Game): Promise<Build | undefined> {
  const [build] = await db
    .select()
    .from(builds)
    .where(eq(builds.gameId, game.id))
    .orderBy(desc(builds.createdAt))
    .limit(1);
  return build;
}

/** The latest version, optionally of one kind. */
export async function latestVersion(
  db: Db,
  game: Game,
  kind?: Version['kind'],
): Promise<Version | undefined> {
  const [version] = await db
    .select()
    .from(versions)
    .where(
      kind
        ? and(eq(versions.gameId, game.id), eq(versions.kind, kind))
        : eq(versions.gameId, game.id),
    )
    .orderBy(desc(versions.number))
    .limit(1);
  return version;
}

/** A build's status, only if it belongs to one of the kid's games. */
export async function buildForKid(db: Db, kid: Kid, buildId: string): Promise<Build | undefined> {
  if (!/^[0-9a-f-]{36}$/i.test(buildId)) return undefined;
  const [row] = await db
    .select({ build: builds })
    .from(builds)
    .innerJoin(games, eq(games.id, builds.gameId))
    .where(and(eq(builds.id, buildId), eq(games.kidId, kid.id)));
  return row?.build;
}
