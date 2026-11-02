/**
 * The coder agent: Game Spec + manual -> manifest and scripts. Invalid manifests go back to the
 * model with the readable validation errors (the coder only ever sees what a kid's game needs).
 */
import { validateGameManifest, type GameManifest, type GameSpec } from '@sparkplay/spec';
import { loadManual } from './manual.js';
import {
  addUsage,
  costOf,
  emptyUsage,
  type ModelClient,
  type ModelMessage,
  type Usage,
} from './model.js';
import {
  buildRequestText,
  CODER_ROLE,
  fixRequestText,
  parseAnswer,
  type BuildMode,
} from './prompt.js';

export interface CoderResult {
  ok: boolean;
  manifest?: GameManifest;
  scripts?: string;
  notes: string;
  /** Errors left after the last fix round (empty when ok). */
  errors: string[];
  /** Model calls made (1 + fix rounds). */
  calls: number;
  usage: Usage;
  /** Cost of these calls in US dollars (priced by the model that answered each one). */
  costUsd: number;
  /** Models that answered (more than one after a server-side fallback). */
  models: string[];
  /** The conversation, for later fix requests (e.g. with a QA report). */
  messages: ModelMessage[];
}

export interface CoderOptions {
  spec: GameSpec;
  model: ModelClient;
  mode?: BuildMode;
  /** How many times invalid manifests are sent back for fixing. */
  maxFixRounds?: number;
  /** Continue an earlier conversation with this request instead of starting fresh. */
  continueWith?: { messages: ModelMessage[]; request: string };
  system?: string;
}

export function coderSystemPrompt(): string {
  return `${CODER_ROLE}\n\n${loadManual()}`;
}

export async function generateGame(options: CoderOptions): Promise<CoderResult> {
  const system = options.system ?? coderSystemPrompt();
  const messages: ModelMessage[] = options.continueWith
    ? [...options.continueWith.messages, { role: 'user', content: options.continueWith.request }]
    : [{ role: 'user', content: buildRequestText(options.spec, options.mode ?? 'launch') }];
  let usage = emptyUsage();
  let calls = 0;
  let costUsd = 0;
  const models: string[] = [];
  const maxRounds = options.maxFixRounds ?? 2;
  for (let round = 0; ; round++) {
    const response = await options.model.generate({ system, messages: [...messages] });
    calls++;
    usage = addUsage(usage, response.usage);
    costUsd += costOf(response.usage, response.model);
    if (!models.includes(response.model)) models.push(response.model);
    messages.push({ role: 'assistant', content: response.text });
    const answer = parseAnswer(response.text);
    let errors = answer.errors;
    let manifest: GameManifest | undefined;
    if (errors.length === 0) {
      const result = validateGameManifest(answer.manifest);
      if (result.ok) manifest = result.value;
      else errors = result.errors;
    }
    if (manifest) {
      return {
        ok: true,
        manifest,
        ...(answer.scripts !== undefined && { scripts: answer.scripts }),
        notes: answer.notes,
        errors: [],
        calls,
        usage,
        costUsd,
        models,
        messages,
      };
    }
    if (round >= maxRounds)
      return { ok: false, notes: answer.notes, errors, calls, usage, costUsd, models, messages };
    messages.push({ role: 'user', content: fixRequestText(errors) });
  }
}
