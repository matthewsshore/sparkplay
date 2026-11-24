'use server';
/** Server actions for the kid's games. Errors come back as `?error=`. */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getActivePixelPrompt } from '@/admin/prompts';
import { getBuildRunner } from '@/builds';
import { getDb } from '@/db/client';
import { askForMoreLaunches } from '@/kid/allowances';
import { getDirector, runDirector } from '@/kid/director';
import { answerGuided, guidedActionFrom } from '@/kid/guided';
import { chat, createGame, getDesign, launchGame, startSneakPeek } from '@/kid/games';
import {
  cancelMadeHero,
  changeHero,
  chooseHero,
  describeHero,
  heroDrawing,
  startMakingHero,
} from '@/kid/made-hero';
import { requireGame, requireKid } from '@/kid/server';
import { getPixelModel } from '@/pixel/model';

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};
const back = (gameId: string, error?: string, query: Record<string, string> = {}): never => {
  // Revalidate: the redirect goes to the same page, which the client would otherwise reuse.
  revalidatePath(`/games/${gameId}`);
  const params = new URLSearchParams({ ...query, ...(error && { error }) }).toString();
  redirect(`/games/${gameId}${params ? `?${params}` : ''}`);
};

/** Starts a new game; with an `idea` (a starter idea), sends it to Pixel as the first message. */
export async function createGameAction(form?: FormData) {
  const kid = await requireKid();
  const db = await getDb();
  const idea = form ? text(form, 'idea').trim() : '';
  let id = '';
  try {
    // Without a starter idea, the kid makes the game with picture cards first.
    const game = await createGame(db, kid, { guided: !idea });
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
  // A kid who opened the chat from the picture cards ("Tell Pixel more") stays in it.
  back(game.id, result.error, text(form, 'chat') === '1' ? { chat: '1' } : {});
}

/** One picture-card step: a tap, how many, a surprise, "That's it", or the kid's own words. */
export async function guidedAction(form: FormData) {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  const action = guidedActionFrom(form);
  if (!action) return back(game.id, "Let's try that again!");
  // "Make my own" hero: ask about it and draw it (`madeHeroAction`) rather than taking a card.
  if (action.kind === 'tap' && action.step === 'hero' && action.card === 'own') {
    if (game.status !== 'draft') return back(game.id, 'This game is already built.');
    startMakingHero(game.id);
    return back(game.id);
  }
  const db = await getDb();
  const { prompt, version } = await getActivePixelPrompt(db);
  const result = await answerGuided(db, kid, game, action, await getPixelModel(), {
    prompt,
    ...(version !== undefined && { promptVersion: version }),
  });
  back(game.id, result.error);
}

/**
 * "Make my own" hero: the kid's words (checked by Pixel like any words for a step, then drawn), a
 * change to the pictures, the picture they picked, starting again, or back to the ready heroes.
 */
export async function madeHeroAction(form: FormData) {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  if (game.status !== 'draft') return back(game.id, 'This game is already built.');
  const drawing = heroDrawing();
  switch (text(form, 'op')) {
    case 'start':
      startMakingHero(game.id);
      return back(game.id);
    case 'cancel':
      cancelMadeHero(game.id);
      return back(game.id);
    case 'words': {
      const db = await getDb();
      const { prompt, version } = await getActivePixelPrompt(db);
      const words = text(form, 'text');
      const result = await answerGuided(
        db,
        kid,
        game,
        { kind: 'text', step: 'hero', text: words },
        await getPixelModel(),
        { prompt, ...(version !== undefined && { promptVersion: version }) },
      );
      if (result.error) return back(game.id, result.error);
      // Pixel kept the words (personal details removed): draw them. Otherwise Pixel steered
      // away, and the kid is asked again with Pixel's reply.
      const answer = (await getDesign(db, game))?.state.guided?.hero;
      if (answer && 'text' in answer) describeHero(game.id, answer.text, drawing);
      return back(game.id);
    }
    case 'change':
      return back(game.id, changeHero(game.id, text(form, 'text'), drawing) ?? undefined);
    case 'choose':
      return back(game.id, chooseHero(game.id, text(form, 'picture'), drawing) ?? undefined);
  }
  back(game.id, "Let's try that again!");
}

/**
 * "Looks good!": the Game Director reads the ready plan (first round), or gets the kid's answer
 * to its question (`answer`). Then the page shows its next question or the game card.
 */
export async function directorAction(form: FormData) {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  const answer = text(form, 'answer');
  const result = await runDirector(
    await getDb(),
    kid,
    game,
    await getDirector(),
    answer || undefined,
  );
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
