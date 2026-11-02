'use server';
/** Server actions for launched games. Errors come back as `?error=`. */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getActiveClassifierRole, getActivePixelPrompt } from '@/admin/prompts';
import { getBuildRunner } from '@/builds';
import { getDb } from '@/db/client';
import { answerEdit, editChat } from '@/kid/edits';
import { chat, createGame } from '@/kid/games';
import { requireGame } from '@/kid/server';
import { restoreVersion } from '@/kid/versions';
import { getEditClassifier, getPixelModel } from '@/pixel/model';

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};

const backToPlay = (gameId: string, error?: string, extra = ''): never => {
  revalidatePath(`/play/${gameId}`);
  const query = [error && `error=${encodeURIComponent(error)}`, extra].filter(Boolean).join('&');
  redirect(`/play/${gameId}${query ? `?${query}` : ''}`);
};

export async function restoreAction(form: FormData) {
  const { game } = await requireGame(text(form, 'gameId'));
  const result = await restoreVersion(await getDb(), game, text(form, 'versionId'));
  backToPlay(game.id, result.error);
}

export async function editChatAction(form: FormData) {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  const db = await getDb();
  const { role } = await getActiveClassifierRole(db);
  const result = await editChat(
    db,
    kid,
    game,
    text(form, 'message'),
    await getEditClassifier(role),
  );
  // A new-game idea is offered on the next screen ("Start a new game").
  backToPlay(game.id, result.error, result.outcome === 'new-game' ? 'newGame=1' : '');
}

export async function answerEditAction(form: FormData) {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  const result = await answerEdit(
    await getDb(),
    await getBuildRunner(),
    kid,
    game,
    text(form, 'answer') === 'yes',
  );
  backToPlay(game.id, result.error);
}

/** Starts a new game from an idea Pixel said was too big a change, carrying the idea over. */
export async function newGameFromIdeaAction(form: FormData) {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  const db = await getDb();
  let id = '';
  try {
    const created = await createGame(db, kid, { startedFrom: game.id });
    id = created.id;
    const idea = text(form, 'idea').trim();
    if (idea) {
      const { prompt, version } = await getActivePixelPrompt(db);
      await chat(db, kid, created, idea, await getPixelModel(), {
        prompt,
        ...(version !== undefined && { promptVersion: version }),
      });
    }
  } catch (error) {
    backToPlay(game.id, (error as Error).message);
  }
  redirect(`/games/${id}`);
}
