/**
 * Making a game with picture cards (Pixel's guided steps, `@sparkplay/pixel` `guided.ts`): each
 * tap updates the saved answers and the plan in plain code. Words ("something else") go through
 * Pixel's turn, so its model reads them and its safety checks apply.
 */
import { and, eq } from 'drizzle-orm';
import {
  guidedStep,
  KID_WORDS_MAX,
  nextJourneyStep,
  pixelTurn,
  removePersonalInfo,
  stepsFor,
  surprise,
  toggle,
  withGuided,
  withPicture,
  withPlaceLook,
  type GuidedAnswers,
  type GuidedStepId,
  type PixelState,
  type TextModel,
  type TurnOptions,
} from '@sparkplay/pixel';
import type { Db } from '@/db/client';
import { conversations } from '@/db/schema';
import type { Kid } from '@/family/family';
import { measured } from '@/pixel/model';
import { saveDesign, type Game } from './games';
import { describe, heroForWorld, madeDrawing, readMade } from './made';
import { oneAtATime, repeatedAnswer } from './once';

export type GuidedAction =
  | { kind: 'tap'; step: GuidedStepId; card: string }
  | { kind: 'count'; count: number }
  | { kind: 'surprise'; step: GuidedStepId }
  /** "That's it" after picking friends and dangers. */
  | { kind: 'done' }
  | { kind: 'text'; step: GuidedStepId; text: string };

/** How the kid's words for a step are put to Pixel. */
const SAYS: Record<GuidedStepId, string> = {
  kind: 'The kind of game I want:',
  hero: 'My hero is',
  place: 'My game happens in',
  goal: 'You win by',
  extras: 'Friends and dangers in my game:',
  view: 'I want to see my game',
  style: 'I want my game to look like',
  pet: 'The pet that follows me around is',
  fun: 'The fun things I can do:',
};

export const GUIDED_TEXT_MAX = KID_WORDS_MAX;

/** True for a message the kid sent as "something else" on a card step. */
export function isGuidedWords(message: string): boolean {
  return Object.values(SAYS).some((start) => message.startsWith(`${start} `));
}

const isStep = (s: string): s is GuidedStepId =>
  ['kind', 'hero', 'place', 'goal', 'extras', 'view', 'style', 'pet', 'fun'].includes(s);

/** Reads a guided action from a form, or undefined if it isn't one. */
export function guidedActionFrom(form: { get(name: string): unknown }): GuidedAction | undefined {
  const str = (n: string) => {
    const v = form.get(n);
    return typeof v === 'string' ? v : '';
  };
  const step = str('step');
  switch (str('action')) {
    case 'tap':
      return isStep(step) && str('card') ? { kind: 'tap', step, card: str('card') } : undefined;
    case 'count': {
      const count = Number(str('count'));
      return Number.isInteger(count) && count > 0 ? { kind: 'count', count } : undefined;
    }
    case 'surprise':
      return isStep(step) ? { kind: 'surprise', step } : undefined;
    case 'done':
      return { kind: 'done' };
    case 'text':
      return isStep(step) ? { kind: 'text', step, text: str('text') } : undefined;
    default:
      return undefined;
  }
}

/**
 * Applies one card step (a tap, how many, a surprise, "That's it", or words) to the game's
 * plan. Words go to Pixel; if Pixel redirects or refuses them, the step is asked again.
 */
export async function answerGuided(
  db: Db,
  kid: Kid,
  game: Game,
  action: GuidedAction,
  model: TextModel,
  options: TurnOptions & { promptVersion?: number; random?: () => number } = {},
): Promise<{ error?: string; repeat?: boolean }> {
  if (game.status !== 'draft') return { error: 'This game is already built.' };
  // One step at a time per game, so words sent twice by accident are seen as a repeat.
  return oneAtATime(game.id, () => applyGuided(db, kid, game, action, model, options));
}

async function applyGuided(
  db: Db,
  kid: Kid,
  game: Game,
  action: GuidedAction,
  model: TextModel,
  options: TurnOptions & { promptVersion?: number; random?: () => number },
): Promise<{ error?: string; repeat?: boolean }> {
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.gameId, game.id), eq(conversations.phase, 'design')));
  if (!conversation) return { error: 'This game has no conversation.' };
  const before = conversation.state as PixelState;
  const age = before.age;
  let answers: GuidedAnswers = before.guided ?? {};

  switch (action.kind) {
    case 'tap': {
      const fits = guidedStep(action.step, age, answers).cards.some((c) => c.id === action.card);
      if (!fits || !stepsFor().includes(action.step))
        return { error: "That card isn't here any more. Pick another!" };
      answers = toggle(answers, action.step, action.card);
      break;
    }
    case 'count': {
      const goal = answers.goal;
      const counts = guidedStep('goal', age, answers).counts ?? [];
      if (!goal || !('pick' in goal) || !counts.includes(action.count))
        return { error: 'Pick what to collect first!' };
      answers = { ...answers, goal: { ...goal, count: action.count } };
      break;
    }
    case 'surprise':
      if (!stepsFor().includes(action.step)) return { error: 'Try another step!' };
      answers = {
        ...answers,
        [action.step]: surprise(action.step, age, answers, options.random ?? Math.random),
      };
      break;
    case 'done': {
      // "That's it" closes friends and dangers (several taps).
      const extras = answers.extras;
      const pick = extras && 'pick' in extras ? extras.pick : [];
      answers = { ...answers, extras: { pick: pick.length ? pick : ['none'] } };
      break;
    }
    case 'text': {
      const words = action.text.trim();
      if (words === '') return { error: 'Tell Pixel your idea first!' };
      if (words.length > GUIDED_TEXT_MAX)
        return { error: "That's a lot! Can you say it in fewer words?" };
      const said = `${SAYS[action.step]} ${words}`;
      // Sent twice by accident: Pixel already answered these words.
      if (repeatedAnswer(before, said, conversation.updatedAt) !== undefined)
        return { repeat: true };
      const { text } = removePersonalInfo(words);
      const withAnswer: PixelState = {
        ...before,
        guided: { ...answers, [action.step]: { text } },
      };
      const meter = measured(model);
      const result = await pixelTurn(withAnswer, said, meter.model, {
        ...(options.prompt && { prompt: options.prompt }),
      });
      // Pixel steered away from the words (or said no): ask the step again.
      const keep = result.safety === 'ok' || result.safety === 'flag';
      const after: PixelState = {
        ...result.state,
        guided: keep ? withAnswer.guided! : answers,
      };
      after.draft = withGuided(after.draft, after.guided!, age);
      await saveDesign(db, kid, game, conversation.id, before, after, {
        costUsd: meter.cost(),
        promptVersion: options.promptVersion ?? null,
      });
      return {};
    }
  }
  const after: PixelState = {
    ...before,
    guided: answers,
    draft: withGuided(before.draft, answers, age),
    tappedAfterTurn: before.turns,
  };
  await saveDesign(db, kid, game, conversation.id, before, after);
  return {};
}

/**
 * A made world's look (read from the picture the kid picked) on the plan: what to collect there,
 * and its key things for the level.
 */
export async function setPlaceLook(
  db: Db,
  kid: Kid,
  game: Game,
  look: { collect: string; things: string[] },
): Promise<void> {
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.gameId, game.id), eq(conversations.phase, 'design')));
  if (!conversation) return;
  const before = conversation.state as PixelState;
  const answers = withPlaceLook(before.guided ?? {}, look);
  const after: PixelState = {
    ...before,
    guided: answers,
    draft: withGuided(before.draft, answers, before.age),
  };
  await saveDesign(db, kid, game, conversation.id, before, after);
}

/**
 * The kid picked a picture of their own hero or world: that step of the journey is answered
 * (who you are and the world only count from a picture, never from words alone).
 */
export async function setPicture(
  db: Db,
  kid: Kid,
  game: Game,
  step: 'hero' | 'place',
  picture: string,
): Promise<void> {
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.gameId, game.id), eq(conversations.phase, 'design')));
  if (!conversation) return;
  const before = conversation.state as PixelState;
  const answers = withPicture(before.guided ?? {}, step, picture);
  const after: PixelState = {
    ...before,
    guided: answers,
    draft: withGuided(before.draft, answers, before.age),
    // Picking is moving on: Pixel's reply before it is old news.
    tappedAfterTurn: before.turns,
  };
  await saveDesign(db, kid, game, conversation.id, before, after);
}

/**
 * Who you are or the world, named in the kid's own words ("a robot", "a candy land") and not one
 * we have ready: Pixel draws pictures of it for the kid to pick, without asking again. Starts when
 * it is the journey's next step, so the look is known (and, for the world, the hero, who is drawn
 * in it). The words already passed Pixel's checks when the kid said them.
 */
export async function drawWhatTheyNamed(db: Db, kid: Kid, game: Game): Promise<void> {
  if (game.status !== 'draft') return;
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.gameId, game.id), eq(conversations.phase, 'design')));
  if (!conversation) return;
  const state = conversation.state as PixelState;
  const next = nextJourneyStep(state.draft, state.guided);
  if (!next || (next.id !== 'hero' && next.id !== 'place') || !next.named || next.card) return;
  const kind = next.id === 'hero' ? 'hero' : 'world';
  // Already drawing, picking or picked: the kid carries on from there.
  if (readMade(game.id, kind)) return;
  const words = next.named.slice(0, GUIDED_TEXT_MAX);
  const answers: GuidedAnswers = { ...(state.guided ?? {}), [next.id]: { text: words } };
  const after: PixelState = { ...state, guided: answers };
  await saveDesign(db, kid, game, conversation.id, state, after);
  const drawing = madeDrawing(process.env, state.draft.flavor.artStyle?.value);
  const hero =
    kind === 'world' ? heroForWorld(game.id, state.draft.core.hero?.role?.value) : undefined;
  describe(game.id, kind, words, drawing, hero);
}
