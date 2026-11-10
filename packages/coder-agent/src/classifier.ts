/**
 * Edit classifier (first version). A model turns the kid's edit request into a change to the
 * Game Spec (a JSON Patch); the classification itself is deterministic (`classifyEdit` in
 * `@sparkplay/spec`): locked core fields decide new-game, new things make an extension, and
 * drift from the launch spec can raise any edit to a new game. Requests that aren't safe for a
 * kids' game are flagged, not classified.
 */
import {
  classifyEdit,
  validateGameSpec,
  type EditCategory,
  type GameSpec,
  type SpecChange,
} from '@sparkplay/spec';
import { applyPatch, validatePatch, type PatchOp } from '@sparkplay/spec';
import type { ModelClient } from '@sparkplay/model';

export const CLASSIFIER_ROLE = `You help Sparkplay, where kids aged 5-12 make games by talking to an AI designer. A kid wants to change a game they already launched. Turn their request into a change to the game's Game Spec, so the change can be checked against what is locked at launch.

Answer with one \`\`\`json block holding exactly one of these objects:
- {"patch": [...], "summary": "..."}: a JSON Patch (RFC 6902) against the current spec that makes the change, and one short sentence saying what changes. Spec fields are wrapped as {"value": ..., "source": "kid", "locked": false}; a new field needs the whole wrapper (e.g. {"op": "add", "path": "/flavor/enemies", "value": {"value": [{"name": "owl", "behavior": "patrol"}], "source": "kid", "locked": false}}), an existing one only needs its value changed (e.g. {"op": "replace", "path": "/flavor/music/value", "value": "spooky"}). Change only what the kid asked for. Write the change honestly even if it touches a locked field: whether it is allowed is decided afterwards.
  Where a change goes:
  - New things (a new enemy, collectible, hazard or power-up) go in their flavor lists, never in notes.
  - A change to how the hero moves (fly instead of jump), the goal, the controls, or how you win or lose goes in that core field, honestly, even though it is locked.
  - Only tweaks to how things feel, with no field of their own (jump higher, run faster, more coins, a bigger hero), go in a note: {"op": "add", "path": "/notes/-", "value": {"value": "The cat jumps higher.", "source": "kid", "locked": false}}. Every note is wrapped like that, never a plain string. Never reword the hero's role or the goal just to describe such a tweak.
- {"newGame": true, "summary": "..."}: the request is a different game that the spec can't describe as a change (e.g. "make it a racing game").
- {"flag": "..."}: the request isn't OK for a kids' game: real people's names or likenesses, well-known franchise characters or worlds, personal information (real names, addresses, schools), chat with other players, or anything scary, violent or mean beyond cartoon level. Say why in a few words. When unsure, flag.`;

export function classifierRequestText(current: GameSpec, request: string): string {
  return `<current_spec>\n${JSON.stringify(current, null, 2)}\n</current_spec>\n\n<edit_request>\n${request}\n</edit_request>`;
}

export type RequestCategory = EditCategory | 'flagged';

export interface RequestClassification {
  category: RequestCategory;
  /** One sentence: what the edit changes, or why it was flagged. */
  summary: string;
  reasons: string[];
  /** The spec after the edit (absent for flagged and spec-less new-game answers). */
  proposed?: GameSpec;
  patch?: PatchOp[];
  changes: SpecChange[];
  /** Drift of the proposed spec from the launch spec (1 for a new game without a patch). */
  drift: number;
  calls: number;
}

type Parsed =
  | { kind: 'patch'; patch: PatchOp[]; summary: string }
  | { kind: 'new-game'; summary: string }
  | { kind: 'flag'; reason: string };

/**
 * Notes added as plain strings get the field wrapper they need (a common slip that would
 * otherwise reject a perfectly good small change).
 */
export function wrapPlainNotes(patch: unknown): unknown {
  if (!Array.isArray(patch)) return patch;
  return patch.map((op: unknown) => {
    const o = op as { op?: unknown; path?: unknown; value?: unknown };
    const toNotes = typeof o.path === 'string' && /^\/notes\/(-|\d+)$/.test(o.path);
    if (toNotes && (o.op === 'add' || o.op === 'replace') && typeof o.value === 'string')
      return { ...o, value: { value: o.value, source: 'kid', locked: false } };
    return op;
  });
}

function parseClassifierAnswer(text: string): { parsed?: Parsed; errors: string[] } {
  const block = /```json\s*\n([\s\S]*?)```/.exec(text);
  if (!block) return { errors: ['Answer with one ```json block.'] };
  let json: unknown;
  try {
    json = JSON.parse(block[1]!);
  } catch (error) {
    return { errors: [`Not valid JSON: ${(error as Error).message}`] };
  }
  const o = (json ?? {}) as Record<string, unknown>;
  if (typeof o.flag === 'string') return { parsed: { kind: 'flag', reason: o.flag }, errors: [] };
  const summary = typeof o.summary === 'string' ? o.summary : '';
  if (o.newGame === true) return { parsed: { kind: 'new-game', summary }, errors: [] };
  if ('patch' in o) {
    const { patch, errors } = validatePatch(wrapPlainNotes(o.patch));
    return patch ? { parsed: { kind: 'patch', patch, summary }, errors: [] } : { errors };
  }
  return { errors: ['The object needs "patch", "newGame" or "flag".'] };
}

/**
 * Classifies a kid's edit request for a launched game. `launch` is the spec at launch (drift is
 * measured against it); `current` is the latest version (defaults to `launch`).
 */
export async function classifyEditRequest(options: {
  launch: GameSpec;
  current?: GameSpec;
  request: string;
  model: ModelClient;
  maxFixRounds?: number;
  /** The classifier's instructions (default `CLASSIFIER_ROLE`; the admin console can supply others). */
  system?: string;
}): Promise<RequestClassification> {
  const current = options.current ?? options.launch;
  const messages: { role: 'user' | 'assistant'; content: string }[] = [
    { role: 'user', content: classifierRequestText(current, options.request) },
  ];
  const maxRounds = options.maxFixRounds ?? 1;
  let errors: string[] = [];
  for (let round = 0; round <= maxRounds; round++) {
    const response = await options.model.generate({
      system: options.system ?? CLASSIFIER_ROLE,
      messages: [...messages],
    });
    messages.push({ role: 'assistant', content: response.text });
    const calls = round + 1;
    const answer = parseClassifierAnswer(response.text);
    errors = answer.errors;
    const parsed = answer.parsed;
    if (parsed?.kind === 'flag') {
      return {
        category: 'flagged',
        summary: parsed.reason,
        reasons: [parsed.reason],
        changes: [],
        drift: 0,
        calls,
      };
    }
    if (parsed?.kind === 'new-game') {
      return {
        category: 'new-game',
        summary: parsed.summary,
        reasons: ['The request is a different game, not a change to this one.'],
        changes: [],
        drift: 1,
        calls,
      };
    }
    if (parsed?.kind === 'patch') {
      let patched: unknown;
      try {
        patched = applyPatch(current, parsed.patch);
        const valid = validateGameSpec(patched);
        if (valid.ok) {
          const result = classifyEdit(options.launch, current, valid.value);
          return {
            ...result,
            summary: parsed.summary,
            proposed: valid.value,
            patch: parsed.patch,
            calls,
          };
        }
        errors = valid.errors;
      } catch (error) {
        errors = [(error as Error).message];
      }
    }
    messages.push({
      role: 'user',
      content: `That answer has problems. Fix them and answer again in the same format.\n\n<errors>\n${errors.map((e) => `- ${e}`).join('\n')}\n</errors>`,
    });
  }
  // The request couldn't be turned into a valid spec change: when unsure, flag it for a person.
  return {
    category: 'flagged',
    summary: 'The request could not be understood as a change to this game.',
    reasons: errors,
    changes: [],
    drift: 0,
    calls: maxRounds + 1,
  };
}
