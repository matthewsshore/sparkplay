/**
 * Pixel's conversation engine. State is plain JSON (stored by the app between turns). Each
 * turn: personal information is removed from the kid's message, the model answers with a reply
 * and a spec patch, the patch is applied and validated (one fix round), and the readiness check
 * runs. Safety outcomes are logged as events for review.
 */
import {
  applyPatch,
  describeKidLook,
  isEmptyKidLook,
  kidLook,
  kidLookOf,
  LOOK_NOTE,
  validateGameSpec,
  validateGameSpecDraft,
  validatePatch,
  type GameSpec,
  type GameSpecDraft,
  type PatchOp,
} from '@sparkplay/spec';
import type { GuidedAnswers } from './guided.js';
import { removePersonalInfo, REMOVED, type PersonalInfoKind } from './personal-info.js';
import {
  DEFAULT_PIXEL_PROMPT,
  renderPixelPrompt,
  SPEC_FORMAT,
  turnText,
  type PixelPrompt,
} from './prompt.js';
import { journeyNote, nextJourneyStep, withJourneyDefaults } from './journey.js';
import { assumptions, checkReadiness, type Readiness } from './readiness.js';

/** The part of a model client Pixel needs (the coder agent's clients fit). */
export interface TextModel {
  generate(request: {
    system: string;
    messages: { role: 'user' | 'assistant'; content: string }[];
  }): Promise<{ text: string }>;
}

export type SafetyAction = 'ok' | 'redirect' | 'refuse' | 'flag';

export interface SafetyEvent {
  turn: number;
  kind: 'personal-info' | 'redirect' | 'refuse' | 'flag' | 'model-error';
  detail: string;
}

export interface ChatMessage {
  from: 'kid' | 'pixel';
  /** What was said (personal information already removed). */
  text: string;
  /** Pixel only: short answers the kid can tap instead of typing (at most 3). */
  choices?: string[];
}

export interface PixelState {
  version: 1;
  age: number;
  draft: GameSpecDraft;
  messages: ChatMessage[];
  /** Ideas Pixel said can't be built yet (they block readiness until resolved). */
  unsupported: string[];
  safetyEvents: SafetyEvent[];
  turns: number;
  /** The kid's picture-card answers, for a game made with the guided steps (`guided.ts`). */
  guided?: GuidedAnswers;
  /** The turn the kid last answered with a tap (Pixel's reply before it is old news). */
  tappedAfterTurn?: number;
}

export interface TurnResult {
  state: PixelState;
  reply: string;
  safety: SafetyAction;
  readiness: Readiness;
  /** What Pixel assumed, for the "here's what I'll make" moment. */
  assumptions: string[];
  /** The complete spec, once ready. */
  spec?: GameSpec;
  /** Model calls this turn (1, or 2 after a fix round). */
  calls: number;
  /** Short answers the kid can tap (from Pixel's reply). */
  choices: string[];
}

export const EMPTY_DRAFT: GameSpecDraft = { specVersion: 1, core: {}, flavor: {}, notes: [] };

/**
 * Pixel's first message, the same at every age (the talk-first journey, 2026-11-25): one open
 * question. Whatever the kid says is filled in; the journey asks for the rest with galleries.
 */
export const GREETING = "Hi, I'm Pixel! Tell me a little bit about the game you want to play!";

export const MAX_CHOICES = 3;
export const CHOICE_MAX_LENGTH = 40;

export function startConversation(age: number): PixelState {
  return {
    version: 1,
    age,
    draft: structuredClone(EMPTY_DRAFT),
    messages: [{ from: 'pixel', text: GREETING }],
    unsupported: [],
    safetyEvents: [],
    turns: 0,
  };
}

/** How many earlier messages go to the model (the spec draft carries the rest). */
export const HISTORY_MESSAGES = 16;

export const FALLBACK_REPLY = 'Hmm, my thinking cap slipped! Can you tell me that again?';

function readinessNote(r: Readiness, state: Pick<PixelState, 'draft' | 'guided'>): string {
  if (r.ready)
    return 'READY: everything needed is there. Offer to build it and mention your assumptions.';
  // The journey's next step is the only thing to ask; the app shows its gallery.
  const next = nextJourneyStep(state.draft, state.guided);
  const lines = [
    ...(next ? [journeyNote(next)] : r.missing.map((m) => `missing ${m.field}: ${m.question}`)),
    ...r.contradictions.map((c) => `contradiction: ${c}`),
    ...r.unbuildable.map((u) => `can't build: ${u}`),
  ];
  return `NOT READY YET:\n${lines.join('\n')}`;
}

interface Answer {
  reply: string;
  patch: PatchOp[];
  safety: SafetyAction;
  safetyNote?: string;
  unsupported: string[];
  choices: string[];
}

/** Pixel's tap-to-answer choices: short strings only, at most 3, personal information removed. */
function cleanChoices(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((c): c is string => typeof c === 'string')
    .map((c) => removePersonalInfo(c.trim()).text)
    .filter((c) => c.length > 0 && c.length <= CHOICE_MAX_LENGTH && !c.includes(REMOVED))
    .slice(0, MAX_CHOICES);
}

function parseAnswer(text: string): { answer?: Answer; errors: string[] } {
  const block = /```json\s*\n([\s\S]*?)```/.exec(text);
  let json: unknown;
  try {
    json = JSON.parse(block?.[1] ?? '');
  } catch {
    return { errors: ['Answer with one ```json block holding valid JSON.'] };
  }
  const o = (json ?? {}) as Record<string, unknown>;
  const errors: string[] = [];
  if (typeof o.reply !== 'string' || o.reply.trim() === '')
    errors.push('"reply" must be a non-empty string.');
  const patch = validatePatch(o.patch ?? []);
  errors.push(...patch.errors);
  const safety = (o.safety ?? 'ok') as SafetyAction;
  if (!['ok', 'redirect', 'refuse', 'flag'].includes(safety))
    errors.push('"safety" must be ok, redirect, refuse or flag.');
  const unsupported: string[] = Array.isArray(o.unsupported)
    ? o.unsupported.filter((u): u is string => typeof u === 'string')
    : [];
  if (errors.length > 0) return { errors };
  return {
    answer: {
      reply: (o.reply as string).trim(),
      patch: patch.patch!,
      safety,
      ...(typeof o.safetyNote === 'string' && { safetyNote: o.safetyNote }),
      unsupported,
      choices: cleanChoices(o.choices),
    },
    errors: [],
  };
}

/** Personal information anywhere in the spec's text (the model must not add any). */
function personalInfoIn(draft: GameSpecDraft): PersonalInfoKind[] {
  const found = new Set<PersonalInfoKind>();
  const walk = (v: unknown) => {
    if (typeof v === 'string') for (const k of removePersonalInfo(v).found) found.add(k);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(draft);
  return [...found];
}

/**
 * The plan with the look the kid asked for in a message ("a black background", "make it night")
 * kept as a note in plain code, so it reaches the builder whatever the model wrote down. One
 * note: a later message's light or color replaces the earlier one's, and the rest is kept.
 */
export function withLookNote(draft: GameSpecDraft, kidText: string): GameSpecDraft {
  const asked = kidLook(kidText);
  if (isEmptyKidLook(asked)) return draft;
  const old = draft.notes.find((n) => n.value.startsWith(LOOK_NOTE));
  const look = kidLookOf([old?.value.slice(LOOK_NOTE.length), kidText]);
  const note = {
    value: `${LOOK_NOTE} ${describeKidLook(look)}`,
    source: 'kid' as const,
    locked: false,
  };
  if (old?.value === note.value) return draft;
  const notes = draft.notes.filter((n) => n !== old);
  // The notes list is capped: the look note takes the place of the oldest note when it's full.
  if (!old && notes.length >= NOTES_MAX) notes.shift();
  return { ...draft, notes: [...notes, note] };
}

/** How many notes a plan holds (the spec's cap). */
const NOTES_MAX = 20;

export interface TurnOptions {
  /** Pixel's prompt (default: the one in code). The admin console can supply another. */
  prompt?: PixelPrompt;
}

export async function pixelTurn(
  state: PixelState,
  kidText: string,
  model: TextModel,
  options: TurnOptions = {},
): Promise<TurnResult> {
  const turn = state.turns + 1;
  const events: SafetyEvent[] = [];
  const clean = removePersonalInfo(kidText);
  if (clean.found.length > 0)
    events.push({
      turn,
      kind: 'personal-info',
      detail: `Removed from the kid's message: ${clean.found.join(', ')}`,
    });

  const before = checkReadiness(state.draft, state.unsupported, state.guided);
  const history = state.messages.slice(-HISTORY_MESSAGES).map((m) => ({
    role: m.from === 'kid' ? ('user' as const) : ('assistant' as const),
    content: m.text,
  }));
  // The API wants the conversation to start with the user.
  while (history[0]?.role === 'assistant') history.shift();
  const messages = [
    ...history,
    {
      role: 'user' as const,
      content: turnText(state.draft, readinessNote(before, state), clean.text),
    },
  ];
  const system = renderPixelPrompt(options.prompt ?? DEFAULT_PIXEL_PROMPT, state.age);

  let calls = 0;
  let accepted: { answer: Answer; draft: GameSpecDraft } | undefined;
  let errors: string[] = [];
  for (let round = 0; round < 2 && !accepted; round++) {
    const response = await model.generate({ system, messages: [...messages] });
    calls++;
    const parsed = parseAnswer(response.text);
    errors = parsed.errors;
    if (parsed.answer) {
      try {
        // What the kid is never asked (camera, controls, how you lose) follows their answers.
        const patched = validateGameSpecDraft(
          withJourneyDefaults(applyPatch(state.draft, parsed.answer.patch)),
        );
        if (!patched.ok) errors = patched.errors;
        else if (personalInfoIn(patched.value).length > 0)
          errors = [
            'The spec must not contain personal information (names of real people, schools, addresses, contacts).',
          ];
        else accepted = { answer: parsed.answer, draft: patched.value };
      } catch (error) {
        errors = [(error as Error).message];
      }
    }
    if (!accepted) {
      messages.push({ role: 'assistant', content: response.text });
      messages.push({
        role: 'user',
        content: `That answer has problems. Fix them and answer again in the same format.\n<errors>\n${errors.map((e) => `- ${e}`).join('\n')}\n</errors>\n\n${SPEC_FORMAT}`,
      });
    }
  }

  const answer = accepted?.answer;
  // The look the kid asked for is kept in code, unless the message was turned away.
  const safe = !answer || answer.safety === 'ok' || answer.safety === 'redirect';
  const draft = safe
    ? withLookNote(accepted?.draft ?? state.draft, clean.text)
    : (accepted?.draft ?? state.draft);
  const unsupported = answer ? answer.unsupported : state.unsupported;
  // A reply is only shown if it is safe to show: from an accepted answer, or (when the patch
  // failed twice) the last reply, which keeps the conversation going without changing the spec.
  // Only an accepted answer's reply is shown: a rejected one may claim changes that didn't
  // happen ("3 hearts it is!" while the plan stayed the same).
  const reply = removePersonalInfo(answer?.reply ?? FALLBACK_REPLY).text;
  if (!accepted) events.push({ turn, kind: 'model-error', detail: errors.slice(0, 3).join('; ') });
  const safety = answer?.safety ?? 'ok';
  if (safety !== 'ok')
    events.push({ turn, kind: safety, detail: answer?.safetyNote ?? `Pixel chose "${safety}".` });

  // Choices only make sense with an accepted answer (not after a failed turn).
  const choices = answer?.choices ?? [];
  const readiness = checkReadiness(draft, unsupported, state.guided);
  const full = readiness.ready ? validateGameSpec(draft) : undefined;
  const next: PixelState = {
    ...state,
    draft,
    unsupported,
    messages: [
      ...state.messages,
      { from: 'kid', text: clean.text },
      { from: 'pixel', text: reply, ...(choices.length > 0 && { choices }) },
    ],
    safetyEvents: [...state.safetyEvents, ...events],
    turns: turn,
  };
  return {
    state: next,
    reply,
    safety,
    readiness,
    assumptions: assumptions(draft),
    ...(full?.ok && { spec: full.value }),
    calls,
    choices,
  };
}
