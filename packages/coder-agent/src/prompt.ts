/** Prompts for the coder agent, and parsing its answers. */
import type { GameDesign, GameManifest, GameSpec } from '@sparkplay/spec';
import type { QaReport } from '@sparkplay/qa';

export const CODER_ROLE = `You are the Sparkplay coder agent. You turn a kid's Game Spec into a game for the Sparkplay SDK: a manifest (JSON) and, only if the blocks can't express part of the idea, a small src/scripts.ts.

Everything you know about the SDK is in the manual and examples below. Use only what they describe. Follow the rules (determinism, lockdown, child safety, asset slots) and the fairness checklist. Make the game fun and fair for a kid of 5 to 12: the first danger a few seconds away, goals reachable, a friendly intro.`;

export const ANSWER_FORMAT = `Answer with exactly these blocks and nothing that the game needs outside them:

1. One \`\`\`json block: the complete src/manifest.json.
2. Only if needed, one \`\`\`ts block: the complete src/scripts.ts, which exports \`scripts: Record<string, ScriptFn>\` (import type { ScriptFn } from '@sparkplay/sdk'). Leave it out when there are no hooks.

You may add a few sentences of notes before the blocks (assumptions you made).`;

export type BuildMode = 'sneak-peek' | 'launch';

/** The sneak peek the kid played and approved; a launch build extends it. */
export interface ApprovedPeek {
  manifest: GameManifest;
  scripts?: string;
}

/** How the builder is told to follow a Game Director's design. */
export const DESIGN_NOTE = `Follow the game design below exactly; it was made from the kid's spec by the Game Director, and where they differ the design wins. Use its ids as the slot and entity names. Build each level with its layout, counts and win, the rules and spawning it gives, and its look. Write exactly its custom rules in scripts, and no others. Keep every promise: QA will test them by playing. Things listed as not possible stay out.`;

export function buildRequestText(
  spec: GameSpec,
  mode: BuildMode,
  peek?: ApprovedPeek,
  design?: GameDesign,
): string {
  const modeNote =
    mode === 'sneak-peek'
      ? 'This is a SNEAK PEEK build: make one scene, a complete taste of the core loop that a kid can finish in about a minute. Keep it simple.'
      : peek
        ? 'This is a LAUNCH build that extends the sneak peek below, which the kid played and approved. Keep what they liked: the same player (look, movement settings, controls), the same way to win and lose, and the first scene as it is unless the spec asks for more. Add the rest of the full game the spec describes (all levels, everything the peek left out). Answer with the complete files of the full game.'
        : 'This is a LAUNCH build: make the full game the spec describes (all levels).';
  const peekFiles = peek
    ? `\n\n<approved_sneak_peek>\n<manifest>\n${JSON.stringify(peek.manifest, null, 2)}\n</manifest>${peek.scripts ? `\n<scripts file="src/scripts.ts">\n${peek.scripts}</scripts>` : ''}\n</approved_sneak_peek>`
    : '';
  const designPart = design
    ? `\n\n${DESIGN_NOTE}${mode === 'sneak-peek' ? " For this sneak peek, build the design's first level only." : ''}\n\n<game_design>\n${JSON.stringify(design, null, 2)}\n</game_design>`
    : '';
  return `Build this game.\n\n${modeNote}\n\n<game_spec>\n${JSON.stringify(spec, null, 2)}\n</game_spec>${designPart}${peekFiles}\n\n${ANSWER_FORMAT}`;
}

export function fixRequestText(errors: readonly string[]): string {
  return `The manifest has problems. Fix every one below and answer again with the complete files, in the same format.\n\n<errors>\n${errors.map((e) => `- ${e}`).join('\n')}\n</errors>`;
}

/** Most QA failures sent back in one fix request (blockers first). */
export const MAX_QA_FAILURES = 12;

/** A QA report turned into a fix request for the coder. */
export function qaFixRequestText(
  report: QaReport,
  answer = 'Answer again with the complete files, in the same format.',
): string {
  const order = { blocker: 0, major: 1, minor: 2 } as const;
  const failures = [...report.failures].sort((a, b) => order[a.severity] - order[b.severity]);
  const shown = failures.slice(0, MAX_QA_FAILURES);
  const lines = shown.map(
    (f) =>
      `- [${f.severity}] ${f.layer} (${f.suspectedArea}): ${f.message.length > 600 ? `${f.message.slice(0, 600)}...` : f.message}`,
  );
  if (failures.length > shown.length) lines.push(`- ...and ${failures.length - shown.length} more`);
  return `The game failed QA. Fix every blocker and major problem below (minor ones too if it is easy), without changing what the kid asked for. A failed scenario is a test the QA agent wrote from the kid's spec: change the game so it keeps that promise.

Keep everything the spec asks for: the number of lives, how you win (target and count), how you lose, and every hazard, enemy and collectible the kid named must stay in the game. Start from your last answer and change only what these failures need; keep the rest as it was. If a failure seems to ask you to break the spec (more lives than the kid chose, removing a hazard), fix it another way. ${answer}\n\n<qa_failures>\n${lines.join('\n')}\n</qa_failures>`;
}

/**
 * The rescue (2026-11-27, Matt: a kid never gets a failed build): QA kept failing the full idea,
 * so the coder makes the part that fails simpler until the game works, keeping the kid's hero,
 * world and look, and says what it changed in one line the kid is told.
 */
export function simplifyRequestText(report: QaReport): string {
  const order = { blocker: 0, major: 1, minor: 2 } as const;
  const failures = [...report.failures]
    .filter((f) => f.severity !== 'minor')
    .sort((a, b) => order[a.severity] - order[b.severity])
    .slice(0, MAX_QA_FAILURES)
    .map((f) => `- [${f.severity}] ${f.layer}: ${f.message.slice(0, 600)}`);
  return `The game still fails QA after several tries. Make it simpler so that it works: find the part of the game these failures come from and replace it with the simplest version that works. For example: collect the things instead of defeating them, put them in the level instead of spawning them, give the enemy a simple patrol instead of a special rule, or drop the special rule. Keep the kid's hero, world, look, title and the things they named. Start from your last answer.

Start your answer with exactly one line: "Simpler: <one short, friendly sentence telling the kid what you changed>" (for example: "Simpler: you collect the carrots instead of pecking them."). Then answer with the complete files, in the same format.

<qa_failures>
${failures.join('\n')}
</qa_failures>`;
}

/** What the coder said it made simpler (its "Simpler:" line), for the kid. */
export function simplerNote(notes: string): string | undefined {
  const line = /^\s*Simpler:\s*(.+)$/im.exec(notes)?.[1]?.trim();
  return line ? line.replace(/^\W+|["'*`]+/g, '').slice(0, 200) : undefined;
}

export interface ParsedAnswer {
  manifest?: unknown;
  scripts?: string;
  notes: string;
  /** Problems reading the answer itself (missing or broken JSON block). */
  errors: string[];
}

/** Pulls the manifest JSON and optional scripts out of a coder answer. */
export function parseAnswer(text: string): ParsedAnswer {
  const blocks = [...text.matchAll(/```(json|ts|typescript)\s*\n([\s\S]*?)```/g)];
  const json = blocks.find((b) => b[1] === 'json');
  const ts = blocks.find((b) => b[1] === 'ts' || b[1] === 'typescript');
  const notes = text.split('```')[0]!.trim();
  if (!json) return { notes, errors: ['The answer has no ```json block with the manifest.'] };
  try {
    return {
      manifest: JSON.parse(json[2]!),
      ...(ts && { scripts: ts[2]!.trimEnd() + '\n' }),
      notes,
      errors: [],
    };
  } catch (error) {
    return { notes, errors: [`The manifest block is not valid JSON: ${(error as Error).message}`] };
  }
}
