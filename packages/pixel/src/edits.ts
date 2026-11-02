/**
 * Post-launch edits in Pixel. After launch the core idea is locked, so Pixel stops shaping a
 * draft and instead runs each request through the edit classifier:
 *
 * - `minor` / `extension`: Pixel says what will change and asks to go ahead. On yes the app
 *   rebuilds through edit mode with `EditPlan.request` and `EditPlan.spec`.
 * - `new-game`: nothing changes; Pixel steers the kid to "start a new game", carrying the idea.
 * - `flagged`: nothing changes; a friendly reply, and a safety event for review.
 *
 * The classifier is injected (`classifyEditRequest` from `@sparkplay/coder-agent` fits), so
 * Pixel doesn't depend on the build pipeline and tests run without models. Replies are fixed
 * per age band: the classifier's summary is the only model text shown, after personal
 * information is removed.
 */
import type { GameSpec } from '@sparkplay/spec';
import { removePersonalInfo } from './personal-info.js';
import { ageBand, type AgeBand } from './prompt.js';
import type { ChatMessage, SafetyEvent } from './pixel.js';

export type EditCategory = 'minor' | 'extension' | 'new-game' | 'flagged';

/** What Pixel needs from the edit classifier (`RequestClassification` fits). */
export interface EditClassification {
  category: EditCategory;
  summary: string;
  reasons: string[];
  /** The spec after the edit (minor and extension). */
  proposed?: GameSpec;
  drift: number;
}

export type EditClassifier = (options: {
  launch: GameSpec;
  current: GameSpec;
  request: string;
}) => Promise<EditClassification>;

/** An edit the kid can say yes to; on yes the app rebuilds through edit mode with it. */
export interface EditPlan {
  category: 'minor' | 'extension';
  /** The kid's request (personal information removed), for the coder's edit mode. */
  request: string;
  /** What changes, in one sentence. */
  summary: string;
  /** The spec after the edit. */
  spec: GameSpec;
  drift: number;
}

export interface EditState {
  version: 1;
  age: number;
  /** The spec at launch: drift is measured against it. */
  launch: GameSpec;
  /** The latest launched version's spec. */
  current: GameSpec;
  messages: ChatMessage[];
  /** The edit waiting for the kid's yes. */
  pending?: EditPlan;
  safetyEvents: SafetyEvent[];
  turns: number;
}

export type EditOutcome =
  | 'proposed' // a minor or extension edit is waiting for a yes
  | 'new-game' // steered to "start a new game"
  | 'flagged' // not OK for a kids' game, or not understood; logged
  | 'no-change'; // the request doesn't change anything

export interface EditTurnResult {
  state: EditState;
  reply: string;
  outcome: EditOutcome;
  /** The classifier's answer, for the app (e.g. to show the classification). */
  classification: EditClassification;
  /** Set when `outcome` is `proposed`. */
  plan?: EditPlan;
  /** Set when `outcome` is `new-game`: the idea to start the new game with. */
  newGameIdea?: string;
}

const GREETING: Record<AgeBand, string> = {
  little: 'Your game is ready! Want to change something?',
  middle: 'Your game is live! What do you want to change?',
  older: "Your game's live. Want to tweak anything?",
};

export function startEditing(age: number, launch: GameSpec, current?: GameSpec): EditState {
  return {
    version: 1,
    age,
    launch,
    current: current ?? launch,
    messages: [{ from: 'pixel', text: GREETING[ageBand(age)] }],
    safetyEvents: [],
    turns: 0,
  };
}

function withoutPending(state: EditState): EditState {
  const copy = { ...state };
  delete copy.pending;
  return copy;
}

const sentence = (s: string) => {
  const t = s.trim();
  return t === '' ? t : /[.!?]$/.test(t) ? t : `${t}.`;
};

export const EDIT_REPLIES = {
  proposed: {
    little: (s: string) => `${sentence(s)} Should I do it?`,
    middle: (s: string) => `Cool idea! ${sentence(s)} Want me to make that change?`,
    older: (s: string) => `${sentence(s)} Should I build it?`,
  },
  extension: {
    little: (s: string) => `Ooh, something new! ${sentence(s)} Should I add it?`,
    middle: (s: string) => `That adds something new to your game! ${sentence(s)} Should I add it?`,
    older: (s: string) => `That's a bigger addition. ${sentence(s)} Want me to add it?`,
  },
  newGame: {
    little:
      "That sounds like a whole new game! Let's start a new game for it. Your game stays here too!",
    middle:
      "That would make it a different game! Let's start a new game for that idea. You can bring your characters along, and this game stays just how it is.",
    older:
      "That changes what the game is about, so it's a new game. Let's start one for it: you can reuse your characters and world, and this game stays as it is.",
  },
  flagged: {
    little: "Hmm, I can't add that one. What else should we change?",
    middle: "I can't add that to your game. Want to try a different change?",
    older: "That's not something I can add. Got a different change in mind?",
  },
  noChange: {
    little: 'Your game already works like that! What else should we change?',
    middle: 'Your game already does that! Want to change something else?',
    older: "That's already how the game works. Anything else?",
  },
  yes: {
    little: 'Okay! Making your change now!',
    middle: "On it! I'm making your change now.",
    older: 'Building it now.',
  },
  no: {
    little: 'Okay! What else should we change?',
    middle: 'No problem! What else do you want to change?',
    older: 'Got it, leaving it as is. Anything else?',
  },
} as const;

/**
 * One edit request: personal information is removed, the classifier runs, and Pixel answers.
 * A new request replaces any edit still waiting for a yes.
 */
export async function pixelEditTurn(
  state: EditState,
  kidText: string,
  classify: EditClassifier,
): Promise<EditTurnResult> {
  const turn = state.turns + 1;
  const band = ageBand(state.age);
  const events: SafetyEvent[] = [];
  const clean = removePersonalInfo(kidText);
  if (clean.found.length > 0)
    events.push({
      turn,
      kind: 'personal-info',
      detail: `Removed from the kid's message: ${clean.found.join(', ')}`,
    });

  let classification: EditClassification;
  let failed = false;
  try {
    classification = await classify({
      launch: state.launch,
      current: state.current,
      request: clean.text,
    });
  } catch (error) {
    // When unsure, flag it rather than allow it.
    classification = {
      category: 'flagged',
      summary: 'The edit classifier failed.',
      reasons: [(error as Error).message],
      drift: 0,
    };
    events.push({ turn, kind: 'model-error', detail: (error as Error).message });
    failed = true;
  }
  const summary = removePersonalInfo(classification.summary).text;

  let outcome: EditOutcome;
  let reply: string;
  let plan: EditPlan | undefined;
  let newGameIdea: string | undefined;
  const { category, proposed } = classification;
  if (category === 'new-game') {
    outcome = 'new-game';
    reply = EDIT_REPLIES.newGame[band];
    newGameIdea = clean.text;
  } else if (category === 'flagged' || !proposed) {
    outcome = 'flagged';
    reply = EDIT_REPLIES.flagged[band];
    // A classifier failure is already logged as a model error.
    if (category === 'flagged' && !failed)
      events.push({ turn, kind: 'flag', detail: `Edit request flagged: ${summary}` });
    else if (category !== 'flagged')
      events.push({
        turn,
        kind: 'model-error',
        detail: `A ${category} edit came back without a spec.`,
      });
  } else if (JSON.stringify(proposed) === JSON.stringify(state.current)) {
    outcome = 'no-change';
    reply = EDIT_REPLIES.noChange[band];
  } else {
    outcome = 'proposed';
    plan = { category, request: clean.text, summary, spec: proposed, drift: classification.drift };
    reply = (category === 'extension' ? EDIT_REPLIES.extension : EDIT_REPLIES.proposed)[band](
      summary || 'I can change that',
    );
  }

  const next: EditState = {
    ...withoutPending(state),
    ...(plan && { pending: plan }),
    messages: [
      ...state.messages,
      { from: 'kid', text: clean.text },
      { from: 'pixel', text: reply },
    ],
    safetyEvents: [...state.safetyEvents, ...events],
    turns: turn,
  };
  return {
    state: next,
    reply,
    outcome,
    classification,
    ...(plan && { plan }),
    ...(newGameIdea !== undefined && { newGameIdea }),
  };
}

/**
 * The kid's answer to the pending edit. Yes returns the plan to rebuild with; the app calls
 * `editLaunched` once the rebuild passes QA. No drops it.
 */
export function answerPendingEdit(
  state: EditState,
  yes: boolean,
): { state: EditState; reply: string; plan?: EditPlan } {
  const pending = state.pending;
  const rest = withoutPending(state);
  if (!pending) throw new Error('There is no edit waiting for an answer.');
  const reply = (yes ? EDIT_REPLIES.yes : EDIT_REPLIES.no)[ageBand(state.age)];
  return {
    state: { ...rest, messages: [...state.messages, { from: 'pixel', text: reply }] },
    reply,
    ...(yes && { plan: pending }),
  };
}

/** Records a rebuilt version: later edits are classified against its spec. */
export function editLaunched(state: EditState, spec: GameSpec): EditState {
  return { ...state, current: spec };
}
