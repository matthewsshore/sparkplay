/**
 * Edit mode: a launched game plus a small edit request -> a patch, not a rebuild. The coder
 * answers with a JSON Patch against the launched manifest (and a new scripts.ts only if scripts
 * must change). The patch is checked (valid manifest, locked core untouched, small enough), the
 * edited game is written as a new version, and QA re-runs. QA failures go back for a fix.
 */
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { saveSpecScenarios, writeScenarios, type QaReport, type Scenario } from '@sparkplay/qa';
import {
  MOVEMENT_BEHAVIORS,
  validateGameManifest,
  type GameManifest,
  type GameSpec,
} from '@sparkplay/spec';
import type { QaRunner } from './build-loop.js';
import { sandboxQaRunner } from './build-loop.js';
import { coderSystemPrompt } from './coder.js';
import { applyPatch, validatePatch, type PatchOp } from './json-patch.js';
import { repoRoot } from './manual.js';
import {
  addUsage,
  emptyUsage,
  trackCost,
  type ModelClient,
  type ModelMessage,
  type Usage,
} from './model.js';
import { qaFixRequestText } from './prompt.js';
import { gameId, writeGame } from './writer.js';

/** An edit with more operations than this is a rebuild, not an edit. */
export const MAX_EDIT_OPS = 40;

export interface LaunchedGame {
  manifest: GameManifest;
  scripts?: string;
  /** The launched game's folder; its scenarios are re-run on the edited game. */
  dir?: string;
}

/** What a kid can't change after launch, read from a manifest. */
export function lockedCore(manifest: GameManifest) {
  const player = manifest.entities[manifest.player];
  const movement = player?.behaviors.find((b) =>
    (MOVEMENT_BEHAVIORS as readonly string[]).includes(b.type),
  )?.type;
  const winTypes = [
    ...new Set([manifest.rules.win.type, ...manifest.scenes.flatMap((s) => s.win?.type ?? [])]),
  ].sort();
  return {
    player: manifest.player,
    movement: movement ?? 'none',
    controls: manifest.controls ?? 'default',
    winTypes,
    lives: manifest.rules.lives !== undefined,
    timeLimit: manifest.rules.timeLimit !== undefined,
  };
}

/** Readable reasons an edited manifest changes the locked core (empty when it doesn't). */
export function lockedChanges(before: GameManifest, after: GameManifest): string[] {
  const a = lockedCore(before);
  const b = lockedCore(after);
  const out: string[] = [];
  if (a.player !== b.player) out.push(`The player must stay "${a.player}".`);
  if (a.movement !== b.movement) out.push(`The player must keep moving with "${a.movement}".`);
  if (a.controls !== b.controls) out.push(`The controls must stay "${a.controls}".`);
  const newWins = b.winTypes.filter((t) => !a.winTypes.includes(t));
  if (newWins.length > 0)
    out.push(`How you win is locked (${a.winTypes.join(', ')}); don't add ${newWins.join(', ')}.`);
  if (a.lives !== b.lives)
    out.push(a.lives ? 'The game must keep lives (the count can change).' : "Don't add lives.");
  if (a.timeLimit !== b.timeLimit)
    out.push(
      a.timeLimit
        ? 'The game must keep its time limit (the seconds can change).'
        : "Don't add a time limit.",
    );
  return out;
}

export function editRequestText(game: LaunchedGame, request: string): string {
  return `Edit this launched game. The kid asked for this change:

<edit_request>
${request}
</edit_request>

Make the smallest change that does what they asked. The game is launched, so these are locked: the player, how it moves, the controls, how you win and how you lose (counts like lives and seconds can change).

<manifest>
${JSON.stringify(game.manifest, null, 2)}
</manifest>
${game.scripts ? `\n<scripts file="src/scripts.ts">\n${game.scripts}</scripts>\n` : ''}
Answer with:
1. One \`\`\`json block: a JSON Patch (RFC 6902) list of operations on the manifest above, e.g. [{ "op": "replace", "path": "/rules/lives", "value": 5 }]. Use as few operations as you can (at most ${MAX_EDIT_OPS}). Any later fix is also a complete patch against this same manifest.
2. Only if the scripts must change, one \`\`\`ts block with the complete new src/scripts.ts. Leave it out to keep the scripts as they are.
3. One short, friendly sentence for the kid saying what changed.`;
}

export interface ParsedEdit {
  patch?: PatchOp[];
  scripts?: string;
  notes: string;
  errors: string[];
}

export function parseEditAnswer(text: string): ParsedEdit {
  const blocks = [...text.matchAll(/```(json|ts|typescript)\s*\n([\s\S]*?)```/g)];
  const json = blocks.filter((b) => b[1] === 'json');
  const ts = blocks.find((b) => b[1] !== 'json');
  const notes = text.replace(/```[\s\S]*?```/g, '').trim();
  if (json.length !== 1)
    return { notes, errors: [`Answer with exactly one \`\`\`json block (found ${json.length}).`] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(json[0]![2]!);
  } catch (error) {
    return { notes, errors: [`The patch is not valid JSON: ${(error as Error).message}`] };
  }
  const { patch, errors } = validatePatch(parsed);
  return { ...(patch && { patch }), ...(ts && { scripts: ts[2] }), notes, errors };
}

/** Applies a parsed edit to the launched game and checks it. */
export function checkEdit(
  game: LaunchedGame,
  edit: ParsedEdit,
): { manifest?: GameManifest; errors: string[] } {
  if (!edit.patch) return { errors: edit.errors };
  if (edit.patch.length > MAX_EDIT_OPS)
    return {
      errors: [
        `The patch has ${edit.patch.length} operations; an edit has at most ${MAX_EDIT_OPS}. Make a smaller change.`,
      ],
    };
  let patched: unknown;
  try {
    patched = applyPatch(game.manifest, edit.patch);
  } catch (error) {
    return { errors: [(error as Error).message] };
  }
  const result = validateGameManifest(patched);
  if (!result.ok) return { errors: result.errors };
  const locked = lockedChanges(game.manifest, result.value);
  return locked.length > 0 ? { errors: locked } : { manifest: result.value, errors: [] };
}

export interface EditAttemptLog {
  attempt: number;
  request: 'edit' | 'fix-qa';
  coder: { ok: boolean; calls: number; costUsd: number; durationMs: number; errors: string[] };
  qa?: { pass: boolean; failures: number; durationMs: number; problem?: string };
}

export interface EditResult {
  ok: boolean;
  manifest?: GameManifest;
  scripts?: string;
  /** The whole edit as one patch against the launched manifest. */
  patch?: PatchOp[];
  /** True when the edit replaced scripts.ts. */
  scriptsChanged: boolean;
  /** The coder's sentence for the kid. */
  notes: string;
  gameDir?: string;
  report?: QaReport;
  attempts: EditAttemptLog[];
  totals: { costUsd: number; durationMs: number; usage: Usage };
  messages: ModelMessage[];
}

export interface EditOptions {
  game: LaunchedGame;
  /** The kid's edit request (as Pixel summarized it). */
  request: string;
  model: ModelClient;
  /** Id of the edited version's folder (default: `<title>-edit`). */
  id?: string;
  root?: string;
  qa?: QaRunner;
  /** At most this many edit attempts (default 2: the edit and one QA fix). */
  maxAttempts?: number;
  /** Quick fix rounds for an invalid patch inside an attempt (default 2). */
  maxFixRounds?: number;
  /**
   * The spec after the edit. When given, the QA agent rewrites the spec scenarios for it (an
   * edit can change what the spec promises, e.g. more lives). Otherwise the launched game's
   * scenarios re-run as they are.
   */
  spec?: GameSpec;
  qaModel?: ModelClient;
  system?: string;
}

export async function editGame(options: EditOptions): Promise<EditResult> {
  const start = performance.now();
  const { game } = options;
  const system = options.system ?? coderSystemPrompt();
  const qa = options.qa ?? sandboxQaRunner();
  const id = options.id ?? `${gameId(game.manifest.title)}-edit`;
  const root = options.root ?? join(repoRoot, 'games', 'generated');
  const buildDir = join(root, '.builds', id);
  mkdirSync(buildDir, { recursive: true });
  const model = trackCost(options.model);
  const messages: ModelMessage[] = [
    { role: 'user', content: editRequestText(game, options.request) },
  ];
  const attempts: EditAttemptLog[] = [];
  let best:
    { manifest: GameManifest; scripts?: string; patch: PatchOp[]; notes: string } | undefined;
  let report: QaReport | undefined;
  let gameDir: string | undefined;
  let ok = false;
  let scenarioCost = 0;
  let scenarioUsage = emptyUsage();
  let specScenarios: Scenario[] | undefined;

  for (let attempt = 1; attempt <= (options.maxAttempts ?? 2) && !ok; attempt++) {
    const coderStart = performance.now();
    const costBefore = model.costUsd;
    let calls = 0;
    let errors: string[] = [];
    let accepted: typeof best;
    for (let round = 0; round <= (options.maxFixRounds ?? 2); round++) {
      const response = await model.generate({ system, messages: [...messages] });
      calls++;
      messages.push({ role: 'assistant', content: response.text });
      const edit = parseEditAnswer(response.text);
      const checked = checkEdit(game, edit);
      errors = checked.errors;
      if (checked.manifest && edit.patch) {
        const scripts = edit.scripts ?? game.scripts;
        accepted = {
          manifest: checked.manifest,
          ...(scripts !== undefined && { scripts }),
          patch: edit.patch,
          notes: edit.notes,
        };
        break;
      }
      messages.push({
        role: 'user',
        content: `The edit has problems. Fix them and answer again with a complete patch against the launched manifest, in the same format.\n\n<errors>\n${errors.map((e) => `- ${e}`).join('\n')}\n</errors>`,
      });
    }
    const log: EditAttemptLog = {
      attempt,
      request: attempt === 1 ? 'edit' : 'fix-qa',
      coder: {
        ok: accepted !== undefined,
        calls,
        costUsd: model.costUsd - costBefore,
        durationMs: Math.round(performance.now() - coderStart),
        errors,
      },
    };
    attempts.push(log);
    if (!accepted) break; // The coder couldn't make a valid edit; keep the launched game.
    best = accepted;
    gameDir = writeGame(accepted.manifest, accepted.scripts, { id, root }).dir;
    // The launched game's scenarios re-run; for an edited spec the QA agent rewrites the spec
    // ones (once per edit).
    if (game.dir && existsSync(join(game.dir, 'scenarios')))
      cpSync(join(game.dir, 'scenarios'), join(gameDir, 'scenarios'), { recursive: true });
    if (options.spec) {
      if (!specScenarios) {
        const qaModel = trackCost(options.qaModel ?? options.model);
        const written = await writeScenarios({
          spec: options.spec,
          manifest: accepted.manifest,
          model: qaModel,
        });
        scenarioCost += qaModel.costUsd;
        scenarioUsage = addUsage(scenarioUsage, qaModel.usage);
        specScenarios = written.scenarios;
        writeFileSync(
          join(buildDir, 'spec-scenarios.json'),
          `${JSON.stringify(specScenarios, null, 2)}\n`,
        );
      }
      saveSpecScenarios(gameDir, specScenarios);
    }
    const workDir = join(buildDir, `attempt-${attempt}`);
    mkdirSync(workDir, { recursive: true });
    const result = await qa(gameDir, workDir);
    report = result.report;
    ok = report?.pass ?? false;
    log.qa = {
      pass: ok,
      failures: report?.failures.length ?? 0,
      durationMs: result.durationMs,
      ...(result.problem !== undefined && { problem: result.problem }),
    };
    if (!ok && report)
      messages.push({
        role: 'user',
        content: qaFixRequestText(
          report,
          'Answer again with a complete patch against the launched manifest, in the same format.',
        ),
      });
  }

  const usage = addUsage(model.usage, scenarioUsage);
  const result: EditResult = {
    ok,
    ...(best && {
      manifest: best.manifest,
      ...(best.scripts !== undefined && { scripts: best.scripts }),
      patch: best.patch,
    }),
    scriptsChanged: best !== undefined && best.scripts !== game.scripts,
    notes: best?.notes ?? '',
    ...(gameDir !== undefined && { gameDir }),
    ...(report && { report }),
    attempts,
    totals: {
      costUsd: model.costUsd + scenarioCost,
      durationMs: Math.round(performance.now() - start),
      usage,
    },
    messages,
  };
  writeFileSync(
    join(buildDir, 'edit-log.json'),
    `${JSON.stringify({ id, request: options.request, ok, patch: result.patch, attempts, totals: result.totals }, null, 2)}\n`,
  );
  return result;
}
