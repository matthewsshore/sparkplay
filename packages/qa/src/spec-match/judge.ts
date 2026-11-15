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

/**
 * The looks part of the judge, for launches (sneak peeks are sketches on purpose). Same call,
 * same screenshots: the model also scores how good the game looks, so a game that works but
 * looks bare can get one more attempt.
 */
export const LOOKS_ROLE = `Also score how good the game LOOKS for a kid, 0-10, from five parts worth 0-2 each:
- place: the world looks like the place in the spec (a space station has station floors and walls; a forest has trees and grass), not a plain floor or empty colour;
- characters: the hero and enemies are real 3D models (or, in 2D, clear art) of the right kind, not colored shapes;
- scenery: the world has things in it beyond the game's own items (furniture, rocks, trees, machines), so it feels like a place;
- arrangement: items are placed naturally (trails, clusters), not in a neat grid; the screen is neither empty nor cluttered;
- polish: light and colours are pleasant and everything is easy to see.
Be a strict art director, not a kind one; scores are for deciding whether to improve the game. Anchors: a plain floor or field with only the game's own items, or a screen that is half empty (sky, blank floor), is 4 or lower; a recognizable place with a little scenery is about 6; 8 or more means it feels like a real, full place a kid would proudly show a friend.
Things with no model in the library are expected to be shapes: score them, but only suggest fixes the game's code can make (adding scenery, placing items, naming a slot for what it is so the library can find a model, filling empty space).
The "looks" field is REQUIRED, even when there are problems, and comes first. Answer with one \`\`\`json block in this shape instead: {"looks": {"score": <0-10>, "notes": ["<one concrete fix, e.g. add a few consoles and crates as scenery near the walls>", ...]}, "pass": true|false, "problems": [...as above]} (at most 3 notes; none if the score is 8 or more). Looks never make "pass" false.`;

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

export interface LooksVerdict {
  /** 0-10 (five parts worth 0-2). */
  score: number;
  /** Concrete fixes the game's code can make. */
  notes: string[];
}

export interface JudgeResult {
  failures: QaFailure[];
  /** The looks score, when asked for (`looks: true`) and given. */
  looks?: LooksVerdict;
  /** True when the model answered in the expected format. */
  answered: boolean;
  raw: string;
}

export async function judgeSpecMatch(options: {
  spec: GameSpec;
  checkpoints: readonly CheckpointImage[];
  model: VisionModel;
  /** Also score the look (launches; default false). */
  looks?: boolean;
  /** Words the 3D model library knows, so looks notes only suggest models that exist. */
  libraryWords?: readonly string[];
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
    system: options.looks
      ? `${SPEC_MATCH_ROLE}\n\n${LOOKS_ROLE}${
          options.libraryWords?.length
            ? `\nThe model library only has models for these words: ${options.libraryWords.join(', ')}. Only suggest naming a slot for a model when its word is in this list; for anything else (an owl, a dinosaur, a unicorn), suggest other fixes.`
            : ''
        }`
      : SPEC_MATCH_ROLE,
    messages: [{ role: 'user', content }],
  });
  const block = /```json\s*\n([\s\S]*?)```/.exec(response.text);
  let parsed: {
    problems?: { severity?: string; checkpoint?: string; message?: string }[];
    looks?: { score?: unknown; notes?: unknown };
  };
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
  const looks = options.looks ? readLooks(parsed.looks) : undefined;
  return { failures, ...(looks && { looks }), answered: true, raw: response.text };
}

/** The looks verdict from the model's answer, or undefined when it gave none. */
function readLooks(
  raw: { score?: unknown; notes?: unknown } | undefined,
): LooksVerdict | undefined {
  if (typeof raw?.score !== 'number' || !Number.isFinite(raw.score)) return undefined;
  const notes = Array.isArray(raw.notes)
    ? raw.notes.filter((n): n is string => typeof n === 'string' && n.trim() !== '').slice(0, 3)
    : [];
  return { score: Math.max(0, Math.min(10, Math.round(raw.score))), notes };
}
