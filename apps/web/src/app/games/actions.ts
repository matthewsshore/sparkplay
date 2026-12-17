'use server';
/** Server actions for the kid's games. Errors come back as `?error=`. */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getActivePixelPrompt } from '@/admin/prompts';
import { getBuildRunner } from '@/builds';
import { getDb } from '@/db/client';
import { askForMoreLaunches } from '@/kid/allowances';
import { getDirector, runDirector } from '@/kid/director';
import {
  answerGuided,
  drawWhatTheyNamed,
  guidedActionFrom,
  setPicture,
  setPlaceLook,
} from '@/kid/guided';
import { chat, createGame, getDesign, launchGame, startSneakPeek } from '@/kid/games';
import {
  cancelMade,
  askedLookWords,
  changeMade,
  chooseMade,
  chooseWorld,
  piecesOf,
  startPieces,
  describe,
  heroForWorld,
  madeDrawing,
  startMaking,
  type MadeKind,
} from '@/kid/made';
import { requireGame, requireKid } from '@/kid/server';
import type { DesignState } from '@/kid/director';
import { choosePixelModel, getPixelModel } from '@/pixel/model';
import { nameChecker, nameGame } from '@/kid/title-card';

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
  // A hero or world the kid named that we don't have: Pixel draws it for them to pick.
  if (!result.error && !result.repeat) await drawWhatTheyNamed(db, kid, game);
  // A kid who opened the chat from the picture cards ("Tell Pixel more") stays in it.
  back(game.id, result.error, text(form, 'chat') === '1' ? { chat: '1' } : {});
}

/** One picture-card step: a tap, how many, a surprise, "That's it", or the kid's own words. */
export async function guidedAction(form: FormData) {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  const action = guidedActionFrom(form);
  if (!action) return back(game.id, "Let's try that again!");
  // "Make my own" hero or world: ask about it and draw it (`madeAction`) rather than take a card.
  if (
    action.kind === 'tap' &&
    action.card === 'own' &&
    (action.step === 'hero' || action.step === 'place')
  ) {
    if (game.status !== 'draft') return back(game.id, 'This game is already built.');
    startMaking(game.id, action.step === 'hero' ? 'hero' : 'world');
    return back(game.id);
  }
  const db = await getDb();
  const { prompt, version } = await getActivePixelPrompt(db);
  const result = await answerGuided(db, kid, game, action, await getPixelModel(), {
    prompt,
    ...(version !== undefined && { promptVersion: version }),
  });
  if (!result.error && !result.repeat) await drawWhatTheyNamed(db, kid, game);
  back(game.id, result.error);
}

/**
 * A journey tap the browser has already answered (a card, how many, "That's it"): saved here in
 * the background, with no new page. The browser shows the next step at once from the same plain
 * code (`kid/journey-screen.ts`) and reloads the page once its taps are saved.
 */
export async function journeyTapAction(form: FormData): Promise<{ error?: string }> {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  const action = guidedActionFrom(form);
  if (!action || (action.kind !== 'tap' && action.kind !== 'count' && action.kind !== 'done'))
    return { error: "Let's try that again!" };
  const db = await getDb();
  // Taps never reach the model; answerGuided only needs one for words.
  const result = await answerGuided(db, kid, game, action, await getPixelModel());
  if (result.error) return { error: result.error };
  if (!result.repeat) await drawWhatTheyNamed(db, kid, game);
  return {};
}

/**
 * "Make my own" hero or world: the kid's words (checked by Pixel like any words for a step, then
 * drawn), a change to the pictures, the picture they picked, starting again, or back to the cards.
 */
export async function madeAction(form: FormData) {
  const { kid, game } = await requireGame(text(form, 'gameId'));
  if (game.status !== 'draft') return back(game.id, 'This game is already built.');
  const kind: MadeKind = text(form, 'kind') === 'world' ? 'world' : 'hero';
  const step = kind === 'hero' ? 'hero' : 'place';
  const db = await getDb();
  // Every picture and model is drawn in the game's art style, and a world in the look the kid
  // asked for ("a black sky").
  const plan = (await getDesign(db, game))?.state.draft;
  const drawing = madeDrawing(
    process.env,
    plan?.flavor.artStyle?.value,
    askedLookWords(plan),
    plan?.flavor.view?.value,
  );
  // A world's pictures show the kid's hero (their made one, or their words for it).
  const heroOf = async () => {
    const answer = (await getDesign(db, game))?.state.draft.core.hero?.role?.value;
    return kind === 'world' ? heroForWorld(game.id, answer) : undefined;
  };
  switch (text(form, 'op')) {
    case 'start':
      startMaking(game.id, kind);
      return back(game.id);
    case 'cancel':
      cancelMade(game.id, kind);
      return back(game.id);
    case 'words': {
      const { prompt, version } = await getActivePixelPrompt(db);
      const result = await answerGuided(
        db,
        kid,
        game,
        { kind: 'text', step, text: text(form, 'text') },
        await getPixelModel(),
        { prompt, ...(version !== undefined && { promptVersion: version }) },
      );
      if (result.error) return back(game.id, result.error);
      // The same words sent twice by accident: they're already being drawn.
      if (result.repeat) return back(game.id);
      // Pixel kept the words (personal details removed): draw them. Otherwise Pixel steered
      // away, and the kid is asked again with Pixel's reply.
      const answer = (await getDesign(db, game))?.state.guided?.[step];
      if (answer && 'text' in answer) describe(game.id, kind, answer.text, drawing, await heroOf());
      return back(game.id);
    }
    case 'change':
      return back(
        game.id,
        changeMade(game.id, kind, text(form, 'text'), drawing, await heroOf()) ?? undefined,
      );
    case 'choose': {
      if (kind === 'hero') {
        const error = chooseMade(game.id, kind, text(form, 'picture'), drawing);
        if (error) return back(game.id, error);
        await setPicture(db, kid, game, 'hero', text(form, 'picture'));
        // The world they named next: drawn with their hero in it.
        await drawWhatTheyNamed(db, kid, game);
        return back(game.id);
      }
      // A world: its look is read now (what to collect, its things) and put on the plan; its art
      // is drawn and its things made while the kid carries on.
      const draft = (await getDesign(db, game))?.state.draft;
      const chosen = await chooseWorld(
        game.id,
        text(form, 'picture'),
        drawing,
        draft ? piecesOf(draft) : [],
      );
      if (chosen.error) return back(game.id, chosen.error);
      await setPicture(db, kid, game, 'place', text(form, 'picture'));
      if (chosen.look) await setPlaceLook(db, kid, game, chosen.look);
      return back(game.id);
    }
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
  // The plan is ready: its pieces nobody has a model for start being made now, while the Game
  // Director reads it (the director's own things are added after it answers).
  startPiecesOf(game.id, (await getDesign(await getDb(), game))?.state);
  const result = await runDirector(
    await getDb(),
    kid,
    game,
    await getDirector(),
    answer || undefined,
  );
  // Then the things the director's design names (`startPieces` only makes what's new).
  startPiecesOf(game.id, (await getDesign(await getDb(), game))?.state);
  back(game.id, result.error);
}

/** Starts making the plan's pieces nobody has a model for, so they're done by the launch. */
function startPiecesOf(gameId: string, state: DesignState | undefined) {
  const draft = state?.draft;
  if (draft)
    startPieces(
      gameId,
      draft,
      madeDrawing(process.env, draft.flavor.artStyle?.value, undefined, draft.flavor.view?.value),
      state.director?.design,
    );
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

/** The kid names their game and picks the title card's lettering (while it builds). */
export async function titleAction(form: FormData) {
  const { game } = await requireGame(text(form, 'gameId'));
  const model = choosePixelModel().name === 'dev' ? 'dev' : await getPixelModel();
  const error = await nameGame(
    await getDb(),
    game,
    { name: text(form, 'name'), style: text(form, 'style') },
    nameChecker(model),
  );
  return back(game.id, error);
}
