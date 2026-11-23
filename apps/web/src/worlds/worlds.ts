/**
 * Kids' worlds in the web app (picture-first worlds, PLANNING §10b): a world moves from the guided
 * world cards to picture rounds (drawing, then choosing or asking for a change) to building, then
 * plays on its page. Drawing and building run in the background; the page refreshes until
 * they're done.
 *
 * Pictures come from the dev picture provider for now (the world player pictures the world the
 * cards describe; no image key), or from Gemini with `SPARKPLAY_PICTURES=gemini`. Worlds are built in plain code (no model calls), so they cost nothing yet. A
 * world never carries the kid's name (no personal data inside games).
 */
import { execFile } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { and, desc, eq } from 'drizzle-orm';
import type * as CoderAgentModule from '@sparkplay/coder-agent';
import {
  choosePicture,
  geminiPictureProvider,
  lookOf,
  PICTURES_PER_ROUND,
  worldNextStep,
  worldStepsFor,
  worldSurprise,
  worldToggle,
  worldWithChanges,
  type PictureProvider,
  type PictureRounds,
  type WorldAnswers,
  type WorldStepId,
} from '@sparkplay/pixel';
import type { World as WorldDescription } from '@sparkplay/spec';
import { getBundleStore } from '@/builds';
import { APP_DIR, type Db } from '@/db/client';
import { worlds } from '@/db/schema';
import type { Kid } from '@/family/family';
import { singleton } from '@/singleton';

export type WorldRow = typeof worlds.$inferSelect;

const REPO = join(APP_DIR, '..', '..');
/** The world builder and dev pictures, loaded at runtime (not bundled; like real builds). */
const coderAgent = (): Promise<typeof CoderAgentModule> =>
  import(/* turbopackIgnore: true */ '@sparkplay/coder-agent');
/** Picture files: `<dir>/<world id>/round-<n>-<i>.png`, served by /world-pictures. */
export const WORLD_PICTURES_DIR =
  process.env.SPARKPLAY_WORLD_PICTURES_DIR ?? join(APP_DIR, '.data', 'world-pictures');
/** Where worlds are built (inside the repo, so the build finds its packages). */
const WORK_DIR = join(REPO, 'games', 'generated', 'web-worlds');

export const answersOf = (row: WorldRow) => row.answers as WorldAnswers;
export const roundsOf = (row: WorldRow) => row.rounds as PictureRounds;

export async function createWorld(db: Db, kid: Kid): Promise<WorldRow> {
  const [row] = await db.insert(worlds).values({ kidId: kid.id, title: 'My world' }).returning();
  return row!;
}

/** One of the kid's worlds (never another kid's). */
export async function getWorld(db: Db, kid: Kid, id: string): Promise<WorldRow | undefined> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  const [row] = await db
    .select()
    .from(worlds)
    .where(and(eq(worlds.id, id), eq(worlds.kidId, kid.id)));
  return row;
}

export async function listWorlds(db: Db, kid: Kid): Promise<WorldRow[]> {
  return db.select().from(worlds).where(eq(worlds.kidId, kid.id)).orderBy(desc(worlds.updatedAt));
}

async function update(db: Db, id: string, values: Partial<typeof worlds.$inferInsert>) {
  await db
    .update(worlds)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(worlds.id, id));
}

/** A card tapped, a surprise, the kid's words, or "That's it" on the fun step. */
export type CardMove =
  | { kind: 'tap'; step: WorldStepId; card: string }
  | { kind: 'surprise'; step: WorldStepId }
  | { kind: 'text'; step: WorldStepId; text: string }
  | { kind: 'done' };

export function moveAnswers(
  answers: WorldAnswers,
  move: CardMove,
  random = Math.random,
): WorldAnswers {
  switch (move.kind) {
    case 'tap':
      return worldToggle(answers, move.step, move.card);
    case 'surprise':
      return { ...answers, [move.step]: worldSurprise(move.step, random) };
    case 'text':
      return { ...answers, [move.step]: { text: move.text.slice(0, 120) } };
    case 'done': {
      const fun = answers.fun;
      return fun && 'pick' in fun ? { ...answers, fun: { pick: fun.pick } } : answers;
    }
  }
}

/** Saves a card move; when the last step is answered, the first pictures start drawing. */
export async function saveCardMove(db: Db, kid: Kid, row: WorldRow, move: CardMove) {
  const answers = moveAnswers(answersOf(row), move);
  const done = worldNextStep(kid.age, answers) === null;
  const title = worldWithChanges(answers, []).world.title;
  await update(db, row.id, { answers, title, ...(done && { status: 'drawing' as const }) });
  if (done) startDrawing(db, kid, { ...row, answers });
}

export function stepsFor(kid: Kid): WorldStepId[] {
  return worldStepsFor(kid.age);
}

/** Pictures for the next round, from the world the cards and changes describe. */
/**
 * Which pictures: Gemini's image model with `SPARKPLAY_PICTURES=gemini` (and its key), else the
 * dev pictures from the world player (free, no key).
 */
export function pictureChoice(
  env: Record<string, string | undefined> = process.env,
): 'gemini' | 'dev' {
  return env.SPARKPLAY_PICTURES === 'gemini' ? 'gemini' : 'dev';
}

export async function pictureProvider(worldId: string): Promise<PictureProvider> {
  if (pictureChoice() === 'gemini')
    return geminiPictureProvider({
      outDir: join(WORLD_PICTURES_DIR, worldId),
      urlPrefix: `/world-pictures/${worldId}`,
    });
  return (await coderAgent()).devPictureProvider({
    outDir: join(WORLD_PICTURES_DIR, worldId),
    urlPrefix: `/world-pictures/${worldId}`,
    workDir: join(WORK_DIR, 'pictures'),
  });
}

/** Background jobs, one at a time per world. */
function jobs(): Map<string, Promise<void>> {
  return singleton('world-jobs', () => new Map<string, Promise<void>>());
}

function runJob(db: Db, worldId: string, job: () => Promise<void>) {
  const running = jobs();
  if (running.has(worldId)) return;
  const promise = job()
    .catch(async (error: unknown) => {
      console.error(`[worlds] ${worldId}:`, error);
      await update(db, worldId, {
        status: 'failed',
        error: (error instanceof Error ? error.message : String(error)).slice(0, 500),
      });
    })
    .finally(() => running.delete(worldId));
  running.set(worldId, promise);
}

/** Waits for a world's background job (tests). */
export async function settle(worldId: string) {
  await jobs().get(worldId);
}

export function startDrawing(db: Db, kid: Kid, row: WorldRow) {
  runJob(db, row.id, async () => {
    const changes = row.changes;
    const { world } = worldWithChanges(answersOf(row), changes);
    const rounds = roundsOf(row);
    const round = rounds.rounds.length + 1;
    const pictures = await (
      await pictureProvider(row.id)
    ).draw({
      world,
      look: lookOf(world),
      round,
      count: PICTURES_PER_ROUND,
      ...(changes.length && { change: changes.at(-1)! }),
    });
    const next: PictureRounds = {
      rounds: [...rounds.rounds, { pictures, ...(changes.length && { change: changes.at(-1)! }) }],
    };
    await update(db, row.id, { status: 'pictures', rounds: next, error: null });
  });
}

/** The kid asked for a change: draw another round. */
export async function askForChange(db: Db, kid: Kid, row: WorldRow, change: string) {
  const changes = [...row.changes, change.slice(0, 120)];
  await update(db, row.id, { changes, status: 'drawing' });
  startDrawing(db, kid, { ...row, changes });
}

/** The kid chose a picture: build the world. */
export async function chooseAndBuild(db: Db, kid: Kid, row: WorldRow, pictureId: string) {
  const rounds = choosePicture(roundsOf(row), pictureId);
  if (!rounds.chosen) return;
  await update(db, row.id, { rounds, status: 'building' });
  startBuilding(db, kid, { ...row, rounds });
}

export function startBuilding(db: Db, kid: Kid, row: WorldRow) {
  runJob(db, row.id, async () => {
    const { world } = worldWithChanges(answersOf(row), row.changes);
    const buildId = crypto.randomUUID();
    const dir = join(WORK_DIR, row.id);
    mkdirSync(WORK_DIR, { recursive: true });
    (await coderAgent()).buildWorld(world, dir);
    const vite = join(REPO, 'node_modules', 'vite', 'bin', 'vite.js');
    await promisify(execFile)(process.execPath, [vite, 'build', '--logLevel', 'error'], {
      cwd: dir,
    });
    getBundleStore().putDist(`${row.id}/${buildId}`, join(dir, 'dist'));
    rmSync(dir, { recursive: true, force: true });
    await update(db, row.id, {
      status: 'ready',
      world: world,
      buildId,
      title: world.title,
      error: null,
    });
  });
}

/** Try again after a failure: back to drawing if no picture was chosen, else building. */
export async function retry(db: Db, kid: Kid, row: WorldRow) {
  const building = Boolean(roundsOf(row).chosen);
  await update(db, row.id, { status: building ? 'building' : 'drawing', error: null });
  if (building) startBuilding(db, kid, row);
  else startDrawing(db, kid, row);
}

export function worldDescription(row: WorldRow): WorldDescription | undefined {
  return row.world as unknown as WorldDescription | undefined;
}
