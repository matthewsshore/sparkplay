/**
 * Changes after launch: the kid asks Pixel, the edit classifier decides what kind of change it
 * is, and on the kid's yes an edit build runs (edit mode + QA). Big changes are steered to
 * "start a new game". The edit conversation's `current` spec always follows the latest version,
 * so going back to an earlier version is respected.
 */
import { and, eq, sql } from 'drizzle-orm';
import {
  answerPendingEdit,
  editLaunched,
  pixelEditTurn,
  startEditing,
  type EditClassifier,
  type EditOutcome,
  type EditState,
} from '@sparkplay/pixel';
import type { Db } from '@/db/client';
import { conversations, safetyEvents } from '@/db/schema';
import type { Kid } from '@/family/family';
import { requestBuild, type BuildRunner } from '@/builds/runner';
import { alertWellbeing } from '@/safety/wellbeing-alerts';
import { recordSpend } from '@/spend/spend';
import { gameAllowance, LIMITS } from './allowances';
import { latestVersion, MAX_MESSAGE_LENGTH, type Game } from './games';

async function loadEdit(
  db: Db,
  kid: Kid,
  game: Game,
): Promise<{ id: string; state: EditState } | undefined> {
  if (game.status !== 'launched' || !game.launchSpec) return undefined;
  const latest = await latestVersion(db, game);
  const current = latest?.spec ?? game.launchSpec;
  const [row] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.gameId, game.id), eq(conversations.phase, 'edit')));
  if (row) return { id: row.id, state: editLaunched(row.state as EditState, current) };
  const state = startEditing(kid.age, game.launchSpec, current);
  const [created] = await db
    .insert(conversations)
    .values({ gameId: game.id, phase: 'edit', state })
    .returning();
  return { id: created!.id, state };
}

/** The edit conversation for a launched game (created on first use). */
export async function getEditState(db: Db, kid: Kid, game: Game): Promise<EditState | undefined> {
  return (await loadEdit(db, kid, game))?.state;
}

async function save(
  db: Db,
  kid: Kid,
  game: Game,
  id: string,
  before: EditState,
  after: EditState,
  costUsd = 0,
) {
  const events = after.safetyEvents.slice(before.safetyEvents.length);
  await db.transaction(async (tx) => {
    await tx
      .update(conversations)
      .set({
        state: after,
        costUsd: sql`${conversations.costUsd} + ${costUsd}`,
        updatedAt: new Date(),
      })
      .where(eq(conversations.id, id));
    await recordSpend(tx, 'pixel', costUsd, game.id);
    if (events.length > 0)
      await tx.insert(safetyEvents).values(
        events.map((e) => ({
          kidId: kid.id,
          gameId: game.id,
          conversationId: id,
          kind: e.kind,
          detail: e.detail,
          turn: e.turn,
        })),
      );
  });
  alertWellbeing(events, { kidAge: kid.age });
}

export type EditChatResult =
  | { outcome: EditOutcome; newGameIdea?: string; error?: undefined }
  | { outcome?: undefined; error: string };

/** One change request to Pixel. */
export async function editChat(
  db: Db,
  kid: Kid,
  game: Game,
  text: string,
  classify: EditClassifier,
): Promise<EditChatResult> {
  const message = text.trim();
  if (message === '') return { error: 'Tell Pixel what to change first!' };
  if (message.length > MAX_MESSAGE_LENGTH) return { error: 'Can you say it in fewer words?' };
  const loaded = await loadEdit(db, kid, game);
  if (!loaded) return { error: 'Only a launched game can be changed.' };
  const result = await pixelEditTurn(loaded.state, message, classify);
  const cost = (result.classification as { costUsd?: unknown }).costUsd;
  await save(
    db,
    kid,
    game,
    loaded.id,
    loaded.state,
    result.state,
    typeof cost === 'number' ? cost : 0,
  );
  return {
    outcome: result.outcome,
    ...(result.newGameIdea !== undefined && { newGameIdea: result.newGameIdea }),
  };
}

export type AnswerResult =
  { building: boolean; error?: undefined } | { building?: undefined; error: string };

/** The kid's yes or no to the proposed change; yes starts an edit build. */
export async function answerEdit(
  db: Db,
  runner: BuildRunner,
  kid: Kid,
  game: Game,
  yes: boolean,
): Promise<AnswerResult> {
  const loaded = await loadEdit(db, kid, game);
  if (!loaded?.state.pending) return { error: 'There is no change waiting.' };
  if (yes && (await gameAllowance(db, game.id)).edits.left === 0)
    return { error: `You've used all ${LIMITS.editsPerGame} changes for this game.` };
  if (yes) {
    const plan = loaded.state.pending;
    const build = await requestBuild(db, runner, {
      gameId: game.id,
      kind: 'edit',
      spec: plan.spec,
      request: plan.request,
    });
    if (build.error) return { error: build.error };
  }
  const answered = answerPendingEdit(loaded.state, yes);
  await save(db, kid, game, loaded.id, loaded.state, answered.state);
  return { building: yes };
}
