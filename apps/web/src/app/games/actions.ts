'use server';
/** Server actions for the kid's games. Errors come back as `?error=`. */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getActivePixelPrompt } from '@/admin/prompts';
import { getBuildRunner } from '@/builds';
import { getDb } from '@/db/client';
import { askForMoreLaunches } from '@/kid/allowances';
import { chat, createGame, launchGame, startSneakPeek } from '@/kid/games';
import { requireGame, requireKid } from '@/kid/server';
import { getPixelModel } from '@/pixel/model';

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};
const back = (gameId: string, error?: string): never => {
  // Revalidate: the redirect goes to the same page, which the client would otherwise reuse.
  revalidatePath(`/games/${gameId}`);
  redirect(`/games/${gameId}${error ? `?error=${encodeURIComponent(error)}` : ''}`);
};

/** Starts a new game; with an `idea` (a starter idea), sends it to Pixel as the first message. */
export async function createGameAction(form?: FormData) {
  const kid = await requireKid();
  const db = await getDb();
  const idea = form ? text(form, 'idea').trim() : '';
  let id = '';
  try {
    const game = await createGame(db, kid);
    id = game.id;
    if (idea) {
      const { prompt, version } = await getActivePixelPrompt(db);
      await chat(db, kid, game, idea, await getPixelModel(), {
        prompt,
        ...(version !== undefined && { promptVersion: version }),
      });
    }
  } catch (error) {
    redirect(`/games?error=${encodeURIComponent((error as Error).message)}`);
  }
  redirect(`/games/${id}`);
}

export async function chatAction(form: FormData) {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  const db = await getDb();
  const { prompt, version } = await getActivePixelPrompt(db);
  const result = await chat(db, kid, game, text(form, 'message'), await getPixelModel(), {
    prompt,
    ...(version !== undefined && { promptVersion: version }),
  });
  back(game.id, result.error);
}

export async function sneakPeekAction(form: FormData) {
  const { game } = await requireGame(text(form, 'gameId'));
  const result = await startSneakPeek(await getDb(), await getBuildRunner(), game);
  back(game.id, result.error);
}

export async function launchAction(form: FormData) {
  const { game } = await requireGame(text(form, 'gameId'));
  const result = await launchGame(await getDb(), await getBuildRunner(), game);
  if (result.outOfLaunches) {
    revalidatePath(`/games/${game.id}`);
    redirect(`/games/${game.id}?outOfLaunches=1`);
  }
  back(game.id, result.error);
}

/** "Ask a grown-up" for more launches this month. */
export async function askForLaunchesAction(form: FormData) {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  const result = await askForMoreLaunches(await getDb(), kid.id, game.id);
  revalidatePath(`/games/${game.id}`);
  redirect(
    `/games/${game.id}?${result.error ? `error=${encodeURIComponent(result.error)}` : 'asked=1'}`,
  );
}
