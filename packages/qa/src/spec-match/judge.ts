/**
 * The spec-match vision judge (QA layer 5, model part). Checkpoint screenshots from the
 * spec-match layer plus the Game Spec go to a vision model, which flags blank, broken or
 * off-concept screens. It runs outside the QA sandbox (it needs a model); the model is passed
 * in, so QA doesn't depend on a model SDK.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GameSpec } from '@sparkplay/spec';
import type { QaFailure, Severity } from '../report.js';

export type ContentBlock =
  { type: 'text'; text: string } | { type: 'image'; mediaType: 'image/png'; data: string };

/** The part of a model client the judge needs (the coder agent's clients fit). */
export interface VisionModel {
  generate(request: {
    system: string;
    messages: { role: 'user' | 'assistant'; content: string | ContentBlock[] }[];
  }): Promise<{ text: string }>;
}

export const SPEC_MATCH_ROLE = `You are the Sparkplay QA agent. A kid aged 5-12 described a game; an AI built it. You get the kid's Game Spec and screenshots of the built game at checkpoints (start, playing, end). Decide whether the screens work and fit what the kid asked for.

Flag:
- blank or broken screens: nothing to see, everything one colour, the player missing, things drawn off-screen or on top of each other so the game can't be followed, unreadable text;
- off-concept screens: clearly not the game in the spec (a different kind of game, or the wrong world entirely);
- anything not OK for young kids.

How the checkpoints are taken (don't flag what follows from this):
- "start": just after the first scene begins.
- "playing": a test bot plays for a few seconds and can't be hurt, so lives don't drop there.
- "end": a SEPARATE run from a fresh start, where a test bot uses cheats to jump straight to the goal. Its score, coins and lives don't continue from "playing" (a score of 0 there is normal).
- The camera follows the player, so things placed elsewhere in a big level (a goal at the far end, say) may not be in every screenshot.
- 3D games use ready-made models from a fixed library, picked by the platform (not the coder). A model that is the right kind of thing matches even if its color, style or details differ from the spec (a gray cat for "an orange cat", a cube-shaped animal, a boy for "a knight"). Things with no model in the library are drawn as colored shapes; that's expected. Only flag a model that is clearly the wrong kind of thing (a person for a dinosaur).

Don't flag simple placeholder art: early builds draw characters and items as coloured shapes (circles, squares, stars, diamonds), and sneak peeks draw them as coloured pencil outlines on graph paper. Judge whether the shapes, colours, layout and text plausibly fit the spec. When unsure whether something is broken, say so as a minor problem.

Answer with one \`\`\`json block: {"pass": true|false, "problems": [{"severity": "blocker"|"major"|"minor", "checkpoint": "<name>", "message": "<what is wrong, in one sentence>"}]}. "pass" is false if any problem is a blocker or major.`;

export interface CheckpointImage {
  name: string;
  file: string;
}

/** Checkpoints saved by the spec-match layer in a QA work folder. */
export function loadCheckpoints(workDir: string): CheckpointImage[] {
  const file = join(workDir, 'checkpoints.json');
  if (!existsSync(file)) return [];
  return (JSON.parse(readFileSync(file, 'utf8')) as CheckpointImage[]).filter((c) =>
    existsSync(c.file),
  );
}

export interface JudgeResult {
  failures: QaFailure[];
  /** True when the model answered in the expected format. */
  answered: boolean;
  raw: string;
}

export async function judgeSpecMatch(options: {
  spec: GameSpec;
  checkpoints: readonly CheckpointImage[];
  model: VisionModel;
}): Promise<JudgeResult> {
  if (options.checkpoints.length === 0) return { failures: [], answered: false, raw: '' };
  const content: ContentBlock[] = [
    { type: 'text', text: `<game_spec>\n${JSON.stringify(options.spec, null, 2)}\n</game_spec>` },
  ];
  for (const c of options.checkpoints) {
    content.push({ type: 'text', text: `Checkpoint "${c.name}":` });
    content.push({
      type: 'image',
      mediaType: 'image/png',
      data: readFileSync(c.file).toString('base64'),
    });
  }
  const response = await options.model.generate({
    system: SPEC_MATCH_ROLE,
    messages: [{ role: 'user', content }],
  });
  const block = /```json\s*\n([\s\S]*?)```/.exec(response.text);
  let parsed: { problems?: { severity?: string; checkpoint?: string; message?: string }[] };
  try {
    parsed = JSON.parse(block?.[1] ?? '') as typeof parsed;
  } catch {
    // An unreadable verdict shouldn't fail a game; it is reported as a note-level problem.
    return {
      failures: [
        {
          layer: 'spec-match',
          severity: 'minor',
          message: 'The vision check gave no readable verdict.',
          suspectedArea: 'qa/spec-match',
        },
      ],
      answered: false,
      raw: response.text,
    };
  }
  const severities: Severity[] = ['blocker', 'major', 'minor'];
  const failures = (parsed.problems ?? []).map((p): QaFailure => {
    const shot = options.checkpoints.find((c) => c.name === p.checkpoint);
    return {
      layer: 'spec-match',
      severity: severities.includes(p.severity as Severity) ? (p.severity as Severity) : 'minor',
      message: `${p.checkpoint ? `At "${p.checkpoint}": ` : ''}${p.message ?? 'a problem with the screen'}`,
      suspectedArea: 'src/manifest.json (assets, layout)',
      ...(shot && { screenshots: [shot.file] }),
    };
  });
  return { failures, answered: true, raw: response.text };
}
