/**
 * Pixel's conversation engine. State is plain JSON (stored by the app between turns). Each
 * turn: personal information is removed from the kid's message, the model answers with a reply
 * and a spec patch, the patch is applied and validated (one fix round), and the readiness check
 * runs. Safety outcomes are logged as events for review.
 */
import {
  applyPatch,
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
 * Pixel's first message, by age. Besides saying hello it hints at what the builders do best
 * (animal heroes, jumping, running and flying, collecting and dodging), so kids start from
 * ideas that build well and get real 3D characters, and (for older kids) that copies of big
 * games aren't possible but a new game in that style is.
 */
export const GREETINGS = {
  little:
    "Hi! I'm Pixel! Let's make a game together! I'm great at games with animals, like a cat that jumps or a bunny that dodges spikes. Who should be the hero?",
  middle:
    "Hi, I'm Pixel! I help kids make their own games. I'm best at jumping, running and flying games: an animal, an astronaut or a little alien hero collecting coins or stars and dodging dangers. I can't copy games like Minecraft, but I can make a brand-new one! What do you want to make?",
  older:
    "Hey, I'm Pixel. Tell me about the game you want to make. I'm best at platform, runner, flying and top-down games: a hero (an animal, an astronaut, a little alien) collecting things and dodging dangers. I can't copy big games like Minecraft or Mario, but a new game in that style works. What's the idea?",
} as const;

/** Tap-to-answer choices for the greeting: ideas that build well (none for the oldest kids). */
export const GREETING_CHOICES = {
  little: ['A cat', 'A bunny', 'A penguin'],
  middle: ['A ninja cat on rooftops', 'An astronaut on the moon', 'A bunny dodging bombs'],
  older: [],
} as const;

export const MAX_CHOICES = 3;
export const CHOICE_MAX_LENGTH = 40;

export function startConversation(age: number): PixelState {
  const band = age <= 7 ? 'little' : age <= 10 ? 'middle' : 'older';
  const choices = [...GREETING_CHOICES[band]];
  return {
    version: 1,
    age,
    draft: structuredClone(EMPTY_DRAFT),
    messages: [{ from: 'pixel', text: GREETINGS[band], ...(choices.length > 0 && { choices }) }],
    unsupported: [],
    safetyEvents: [],
    turns: 0,
  };
}

/** How many earlier messages go to the model (the spec draft carries the rest). */
export const HISTORY_MESSAGES = 16;

export const FALLBACK_REPLY = 'Hmm, my thinking cap slipped! Can you tell me that again?';

function readinessNote(r: Readiness): string {
  if (r.ready)
    return 'READY: everything needed is there. Offer to build it and mention your assumptions.';
  const lines = [
    ...r.missing.map((m) => `missing ${m.field}: ${m.question}`),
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

  const before = checkReadiness(state.draft, state.unsupported);
  const history = state.messages.slice(-HISTORY_MESSAGES).map((m) => ({
    role: m.from === 'kid' ? ('user' as const) : ('assistant' as const),
    content: m.text,
  }));
  // The API wants the conversation to start with the user.
  while (history[0]?.role === 'assistant') history.shift();
  const messages = [
    ...history,
    { role: 'user' as const, content: turnText(state.draft, readinessNote(before), clean.text) },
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
        const patched = validateGameSpecDraft(applyPatch(state.draft, parsed.answer.patch));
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
  const draft = accepted?.draft ?? state.draft;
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
  const readiness = checkReadiness(draft, unsupported);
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
