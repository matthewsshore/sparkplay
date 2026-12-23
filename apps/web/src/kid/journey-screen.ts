/**
 * The journey screen worked out in plain code, the same on the server and on the kid's device: a
 * card tap moves to the next step at once in the browser (`components/journey-view.tsx`), and the
 * server saves the same answers in the background (`answerGuided`). Imports only the browser-safe
 * part of `@sparkplay/pixel`.
 */
import {
  guidedStep,
  MAKE_OWN,
  nextJourneyStep,
  setPick,
  stepsFor,
  toggle,
  withGuided,
  type GuidedAnswers,
  type GuidedCard,
  type GuidedStepId,
  type GuidedStepView,
} from '@sparkplay/pixel/journey';
import type { PixelState } from '@sparkplay/pixel';
import type { PixelMood } from '@/components/pixel-character';

export interface JourneyScreen {
  /** What Pixel says: its reply to the kid's words, or the step's question. */
  say: string;
  mood: PixelMood;
  /** The open question: the kid hasn't told Pixel anything yet. */
  open?: boolean;
  /** The gallery for the next thing Pixel needs. */
  step?: GuidedStepView;
  /** Cards already picked on this step. */
  picked: string[];
  /** A collect goal is picked: how many. */
  counts?: readonly number[];
  /** Who you are or the world, in the kid's words (the "Make my own" bar starts with them). */
  named?: string;
  /** The step before, to go back to. */
  previous?: GuidedStepId;
}

/** What the journey needs of Pixel's state, small enough to send to the browser. */
export interface JourneyState {
  age: number;
  draft: PixelState['draft'];
  guided: GuidedAnswers;
  turns: number;
  tappedAfterTurn?: number;
  /** Pixel's first words (the open question). */
  greeting: string;
  kidSpoke: boolean;
  /** The last two messages (Pixel's reply to the kid's words leads the screen). */
  last: { from: string; text: string }[];
}

export function journeyStateOf(state: PixelState): JourneyState {
  return {
    age: state.age,
    draft: state.draft,
    guided: state.guided ?? {},
    turns: state.turns,
    ...(state.tappedAfterTurn !== undefined && { tappedAfterTurn: state.tappedAfterTurn }),
    greeting: state.messages[0]?.text ?? '',
    kidSpoke: state.messages.some((m) => m.from === 'kid'),
    last: state.messages.slice(-2).map(({ from, text }) => ({ from, text })),
  };
}

/** A tap on the journey that plain code answers: a card, how many, or "That's it". */
export type JourneyTap =
  /** `on`: the card picked (or unpicked), so the same tap twice can't undo itself. */
  | { kind: 'tap'; step: GuidedStepId; card: string; on?: boolean }
  | { kind: 'count'; count: number }
  | { kind: 'done' };

/** The answers after a tap, or why it can't be taken. */
export function tapAnswers(
  answers: GuidedAnswers,
  age: number,
  tap: JourneyTap,
): { answers: GuidedAnswers } | { error: string } {
  switch (tap.kind) {
    case 'tap': {
      const fits = guidedStep(tap.step, age, answers).cards.some((c) => c.id === tap.card);
      if (!fits || !stepsFor().includes(tap.step))
        return { error: "That card isn't here any more. Pick another!" };
      return {
        answers:
          tap.on === undefined
            ? toggle(answers, tap.step, tap.card)
            : setPick(answers, tap.step, tap.card, tap.on),
      };
    }
    case 'count': {
      const goal = answers.goal;
      const counts = guidedStep('goal', age, answers).counts ?? [];
      if (!goal || !('pick' in goal) || !counts.includes(tap.count))
        return { error: 'Pick what to collect first!' };
      return { answers: { ...answers, goal: { ...goal, count: tap.count } } };
    }
    case 'done': {
      // "That's it" closes friends and dangers (several taps).
      const extras = answers.extras;
      const pick = extras && 'pick' in extras ? extras.pick : [];
      return { answers: { ...answers, extras: { pick: pick.length ? pick : ['none'] } } };
    }
  }
}

/** The journey after a tap: the answers, the plan they fill in, and Pixel's reply now old news. */
export function afterTap(
  state: JourneyState,
  tap: JourneyTap,
): { state: JourneyState } | { error: string } {
  const result = tapAnswers(state.guided, state.age, tap);
  if ('error' in result) return result;
  return {
    state: {
      ...state,
      guided: result.answers,
      draft: withGuided(state.draft, result.answers, state.age),
      tappedAfterTurn: state.turns,
    },
  };
}

/** Pixel's question for each step, when it isn't answering the kid's words. */
const ASK: Record<string, string> = {
  kind: 'What kind of game is it?',
  style: 'What should it look like?',
  goal: 'How do you win?',
  hero: 'Who are you?',
  place: 'What world are you in?',
  extras: 'Anything to watch out for? Pick up to three!',
};

/**
 * Where the kid is in the journey: the open question (nothing said yet), or the gallery for the
 * next thing Pixel needs (or the step asked for with `?step=`, going back). Undefined once every
 * step is answered.
 */
export function journeyScreen(state: JourneyState, asked?: string): JourneyScreen | undefined {
  const answers = state.guided;
  if (!state.kidSpoke && Object.keys(answers).length === 0)
    return { say: state.greeting, mood: 'hello', open: true, picked: [] };
  const steps = stepsFor();
  const next = nextJourneyStep(state.draft, answers);
  const id = steps.includes(asked as GuidedStepId) ? (asked as GuidedStepId) : next?.id;
  if (!id) return undefined;
  const index = steps.indexOf(id);
  const answer = answers[id];
  const picked = answer && 'pick' in answer ? answer.pick : [];
  const view = guidedStep(id, state.age, answers);
  // "Make my own" is the bar under the gallery; a hero or world the kid named opens on its card.
  const card = next?.id === id ? next.card : undefined;
  const cards = view.cards
    .filter((c) => c.id !== MAKE_OWN.id)
    .sort((a, b) => Number(b.id === card) - Number(a.id === card));
  const step = { ...view, cards };
  const collecting =
    id === 'goal' &&
    answer &&
    'pick' in answer &&
    picked[0]?.startsWith('collect-') &&
    !answer.count;
  const thing = collecting
    ? cards.find((c) => c.id === picked[0])?.label.replace(/^Collect /, '')
    : undefined;
  // Pixel's reply to the kid's own words leads; otherwise it asks the step's question.
  const [kidSaid, pixelSaid] = state.last;
  const replied =
    kidSaid?.from === 'kid' &&
    pixelSaid?.from === 'pixel' &&
    !asked &&
    state.tappedAfterTurn !== state.turns;
  const question = thing ? `How many ${thing}?` : (ASK[id] ?? view.question);
  const mood: PixelMood = replied ? 'excited' : id === 'style' ? 'thinking' : 'listening';
  return {
    say: replied ? pixelSaid.text : question,
    mood,
    step,
    picked,
    ...(thing && view.counts && { counts: view.counts }),
    ...(next?.id === id && next.named && !next.card && { named: next.named }),
    ...(index > 0 && { previous: steps[index - 1] }),
  };
}

/**
 * True when the screen after a tap needs the server: every step is answered (the plan screen
 * comes next), or a hero or world the kid named is to be drawn (`drawWhatTheyNamed`).
 */
export function needsServer(screen: JourneyScreen | undefined): boolean {
  return !screen || (screen.named !== undefined && !screen.open);
}

/** A gallery the kid could see next, to fetch its pictures ahead (`nextGalleries`). */
export interface NextGallery {
  step: GuidedStepId;
  cards: readonly GuidedCard[];
}

/**
 * The galleries the next tap (or the kid's first words) can lead to, so the browser can fetch
 * their pictures and clips while the kid looks at this step. Works out each card's tap with the
 * same plain code a tap runs; "how many" is passed through to the step after it.
 */
export function nextGalleries(state: JourneyState, asked?: string): NextGallery[] {
  const here = journeyScreen(state, asked);
  if (!here) return [];
  const found = new Map<GuidedStepId, NextGallery>();
  const add = (screen: JourneyScreen | undefined) => {
    const step = screen?.step;
    if (!screen || !step || screen.open || needsServer(screen)) return;
    if (step.id === here.step?.id && !here.open) return;
    if (!found.has(step.id)) found.set(step.id, { step: step.id, cards: step.cards });
  };
  const after = (from: JourneyState, tap: JourneyTap): JourneyState | undefined => {
    const result = afterTap(from, tap);
    return 'error' in result ? undefined : result.state;
  };
  // Nothing said yet: the kid's words lead to the first gallery still needed.
  if (here.open) {
    add(journeyScreen({ ...state, kidSpoke: true }));
    return [...found.values()];
  }
  const taps: JourneyTap[] = here.counts
    ? here.counts.slice(0, 1).map((count) => ({ kind: 'count', count }))
    : [
        ...(here.step?.cards ?? []).map((card): JourneyTap => ({
          kind: 'tap',
          step: here.step!.id,
          card: card.id,
          on: true,
        })),
        { kind: 'done' },
      ];
  for (const tap of taps) {
    const next = after(state, tap);
    if (!next) continue;
    const screen = journeyScreen(next);
    // A collect goal asks how many on the same step first: look one tap further.
    if (screen?.counts && screen.step?.id === here.step?.id) {
      const counted = after(next, { kind: 'count', count: screen.counts[0]! });
      if (counted) add(journeyScreen(counted));
    } else add(screen);
  }
  return [...found.values()];
}
