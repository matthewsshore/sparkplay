/**
 * The Game Director: the step between talking with the kid and building. Pixel collects the
 * kid's plan (a Game Spec, in the kid's words); the Director, a strong model, turns it into a
 * Game Design the builder follows, deciding what the builder used to invent (characters and
 * things named for the model library, where they go and how many, rules with numbers, custom
 * rules stated plainly, the look, and the promises QA tests). When something the kid must decide
 * is missing, it asks Pixel one to three questions for the kid instead, each with tap choices;
 * after `maxRounds` rounds it must design with sensible defaults.
 *
 * No personal information goes in or out: the plan and the kid's messages are already cleaned
 * by Pixel, and the design holds no kid-facing text.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BACKDROP_PIECES,
  ControlSchemeSchema,
  GAME_BACKDROPS,
  GAME_THEMES,
  MOODS,
  MovementStyleSchema,
  PowerUpEffectSchema,
  THEME_PLACES,
  THING_BEHAVIORS,
  THING_ROLES,
  validateGameDesign,
  type GameDesign,
  type GameSpec,
} from '@sparkplay/spec';
import type { ModelClient } from '@sparkplay/model';
import { repoRoot } from './manual.js';
import { libraryWords } from './models.js';

/** A question for the kid, asked by Pixel, with tap choices. */
export interface DirectorQuestion {
  /** Short and friendly, for a 5-12 year old ("Should your dragon fly or walk?"). */
  question: string;
  /** Two or three short answers to tap. */
  choices: string[];
  /** What the answer decides, for the record ("hero movement"). */
  about: string;
}

/** A question the kid has answered (by tapping a choice or in their own words). */
export interface DirectorAnswer {
  question: string;
  answer: string;
}

export type DirectorResult =
  | { kind: 'design'; design: GameDesign; calls: number }
  | { kind: 'questions'; questions: DirectorQuestion[]; calls: number }
  | { kind: 'failed'; errors: string[]; calls: number };

export interface DirectOptions {
  spec: GameSpec;
  model: ModelClient;
  /** The kid's age (sets difficulty and how much to ask). */
  age?: number;
  /** The kid's messages to Pixel, already cleaned of personal information. */
  kidMessages?: string[];
  /** Questions asked in earlier rounds and the kid's answers. */
  answers?: DirectorAnswer[];
  /** Which round this is (1-based). On the last round the Director must design. */
  round?: number;
  /** Rounds of questions allowed in all (default 2). */
  maxRounds?: number;
  /** Fix attempts when the design doesn't validate (default 2). */
  maxFixRounds?: number;
}

const options = (values: readonly string[]) => values.join(', ');

/** What the engine can make, generated from the schemas so it never goes stale. */
export function engineSummary(words: readonly string[] = safeLibraryWords()): string {
  return `What the engine can make (use only these):
- Hero movement: ${options(MovementStyleSchema.options)} (platformer and auto-runner are side views; top-down and tap-to-move are walk-around games seen from behind or above; flying is side view).
- Controls: ${options(ControlSchemeSchema.options)}.
- Thing roles: ${options(THING_ROLES)}. Behaviors: ${options(THING_BEHAVIORS)} ("spawned" means it keeps appearing; give it a rules.spawning entry).
- Power-up effects: ${options(PowerUpEffectSchema.options)}.
- Win by collecting N of a thing, reaching a goal thing, surviving N seconds, defeating N of a thing, or reaching a score. Lose by lives (name the things that cost a life), a timer, or never.
- Moods: ${options(MOODS)}.
- 3D walk-around worlds (look.theme): ${options(GAME_THEMES)} (${Object.values(THEME_PLACES).join(', ')}). Without one, the ground is drawn from look.ground's name.
- 3D side-view backdrops (look.backdrop): ${options(GAME_BACKDROPS)}; pick the one that fits the place (${Object.entries(
    BACKDROP_PIECES,
  )
    .filter(([, pieces]) => pieces.length > 0)
    .map(([b]) => b)
    .join(', ')} have scenery; sky is clouds only).
- 3D models exist only for these words; name ids with them where they fit, or the thing is drawn as a colored shape: ${words.join(', ')}.
- One player, no online play, no typing in the game, no real photos, no building or crafting worlds.

What the engine already does by itself (never write these as custom rules):
- Levels are scenes: winning a level loads the next, and winning the last level wins the game. Score and lives carry over; collected counts start again at 0 in each level, so give a level its own win (levels[i].win) when its target differs, like 15 candies in each of two levels.
- After losing a life the hero can't be hurt for 1.5 seconds and blinks.
- The hero always stays inside the play area; the camera follows the hero in big levels.
- Enemies that chase or patrol, things that keep appearing (rules.spawning), power-ups, lives and timers are blocks: describe them with roles, behaviors and rules, not custom rules.`;
}

function safeLibraryWords(): string[] {
  try {
    return libraryWords();
  } catch {
    return [];
  }
}

export const DIRECTOR_ROLE = `You are the Game Director for Sparkplay, where kids aged 5-12 make games by talking to Pixel, a friendly designer. Pixel has collected the kid's plan. Your job: turn it into a complete Game Design that a builder will follow exactly, so the first build is fun, works, and looks good. Decide everything the plan leaves open; don't make the builder guess.

How to design:
- Keep the kid's ideas: their hero, place, goal, dangers and extras. Make the smallest changes needed to make it work, and say in notPossible what can't be done and what you did instead.
- Name every id for what it is, using words the model library knows when one fits ("fox", "gold-coin", "tree"), so it gets a real model.
- Plan each level: where things go (trails and clusters, never neat rows), a clear start with nothing to collect or dodge within about 120 pixels of the hero, scenery near the edges, sensible counts, and kind difficulty for the kid's age (easy for 5-7).
- Scenery makes the place: give 3 to 5 scenery things (role "scenery") that a kid would know the place by at a glance, of mixed sizes (a large landmark, medium plants or props, small details): cacti, palm trees and rocks in a desert; a barn, fences and hay in a farm; shelves, a bed and toys in a bedroom. They only decorate; the platform spreads them over the world.
- Things that keep appearing need a rules.spawning entry; make sure the win can actually be reached (enough things to collect, a reachable goal).
- Write customRules only for what the blocks can't do, each as one plain instruction.
- Promises are what QA will test: at least how you win, how you lose (if you can), and each custom rule, each as one checkable sentence. When a promise is one of these, also give its check, which QA tests in plain code (one thing per check: write two promises for two things):
  - {"type": "collect", "thing", "points"?}: touching one collects it (and adds points to the score).
  - {"type": "touch", "thing", "effect": "lose-life"|"slowed"|"stopped"|"pushed"}: touching one costs a life (an enemy or hazard), slows the hero (sticky slime), stops the hero for a moment (a freeze trap), or knocks the hero back (a bumper). A wall or crate that just blocks the way is none of these: no check for it.
  - {"type": "stomp", "thing"}: landing on an enemy from above removes it (side-view jumping games only).
  - {"type": "follows", "thing"}: an enemy or helper moves toward the hero (a chaser, a pet).
  - {"type": "win"}: the win promise (QA plays the win rule).
  - {"type": "outrun", "thing"}: the hero is faster than this chasing or moving enemy or danger, so it can get away.
  - {"type": "lose-all-lives"}: losing every life ends the game.
  - {"type": "levels-harder"}: each level is bigger or has more to do or avoid than the one before (2+ levels).
  Only give a check that says exactly what the sentence says; leave it out otherwise.

When to ask instead: only when the kid must decide something that changes the game a lot and no sensible default exists (for example, the plan names no hero at all). Ask one to three short, friendly questions a 6-year-old understands, each with two or three tap choices of one to four words. Never ask for names, places they live, schools or anything personal. Don't ask about things you can decide yourself.

Keep it small: at most 3 custom rules (only for what the blocks can't do) and at most 6 promises, each one QA can check by playing (how you win, what costs a life, a custom rule's effect, a safe start), not things only a person could see.

The design's exact format (anything else is rejected):
- designVersion: 1. concept: up to 300 characters.
- look: {view: "2d"|"3d", camera: "behind"|"side"|"above", mood, theme? (walk-around 3D), backdrop? (side-view 3D), ground: an id}.
- hero: {id, description (up to 300), movement, controls, speed: "slow"|"normal"|"fast"}.
- things: 1 to 12 of {id, role, description (up to 300), behavior, points? (collectibles), effect? (power-ups), size: "small"|"medium"|"large"}.
- ids: kebab-case words ("gold-star"), never the hero's id for a thing.
- rules: {win, lose, spawning: [{thing, everySeconds, max}]}; win and lose use the plan's shapes, with targets naming thing ids.
- levels: 1 to 5 of {name, layout (up to 500 characters), counts: {thing id: number}, difficulty: "easy"|"medium"|"hard", win? (this level's own win)}.
- customRules: up to 3 strings. promises: 1 to 6 of {kind: "win"|"lose"|"rule"|"layout", text, check? (above)}. notPossible: up to 5 of {idea, instead}.

Answer with one \`\`\`json block: {"design": <the Game Design>} or {"questions": [{"question": "...", "choices": ["...", "..."], "about": "..."}]}.`;

function example(): string {
  try {
    return readFileSync(join(repoRoot, 'packages/spec/examples/designs/star-dragon.json'), 'utf8');
  } catch {
    return '';
  }
}

/** The Director's system prompt: role, what the engine can make, and an example design. */
export function directorSystem(): string {
  const ex = example();
  return `${DIRECTOR_ROLE}\n\n${engineSummary()}${ex ? `\n\nAn example Game Design (for a different game):\n\`\`\`json\n${ex}\`\`\`` : ''}`;
}

function requestText(o: DirectOptions, mustDesign: boolean): string {
  const parts = [`<kid_plan>\n${JSON.stringify(o.spec, null, 2)}\n</kid_plan>`];
  if (o.age !== undefined) parts.push(`<kid_age>${o.age}</kid_age>`);
  if (o.kidMessages?.length)
    parts.push(`<kid_messages>\n${o.kidMessages.map((m) => `- ${m}`).join('\n')}\n</kid_messages>`);
  if (o.answers?.length)
    parts.push(
      `<kid_answers>\n${o.answers.map((a) => `- ${a.question} → ${a.answer}`).join('\n')}\n</kid_answers>`,
    );
  parts.push(
    mustDesign
      ? 'This is the last round: write the design now, choosing sensible defaults for anything still open.'
      : 'Write the design, or ask questions only if the kid must decide something first.',
  );
  return parts.join('\n\n');
}

/** Questions from a model answer, or errors explaining what's wrong with them. */
function readQuestions(raw: unknown): { questions?: DirectorQuestion[]; errors: string[] } {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 3)
    return { errors: ['questions: give one to three questions.'] };
  const errors: string[] = [];
  const questions = raw.map((q, i) => {
    const o = (q ?? {}) as Record<string, unknown>;
    const question = typeof o.question === 'string' ? o.question.trim() : '';
    const choices = Array.isArray(o.choices)
      ? o.choices
          .filter((c): c is string => typeof c === 'string' && c.trim() !== '')
          .map((c) => c.trim())
      : [];
    if (!question || question.length > 160) errors.push(`questions[${i}]: a short question.`);
    if (choices.length < 2 || choices.length > 3 || choices.some((c) => c.length > 30))
      errors.push(`questions[${i}]: two or three short choices.`);
    return {
      question,
      choices,
      about: typeof o.about === 'string' ? o.about.trim().slice(0, 60) : '',
    };
  });
  return errors.length ? { errors } : { questions, errors };
}

/** One round of the Director: a validated design, questions for the kid, or a failure. */
export async function directGame(o: DirectOptions): Promise<DirectorResult> {
  const round = o.round ?? 1;
  const mustDesign = round >= (o.maxRounds ?? 2);
  const system = directorSystem();
  const messages: { role: 'user' | 'assistant'; content: string }[] = [
    { role: 'user', content: requestText(o, mustDesign) },
  ];
  const fixRounds = o.maxFixRounds ?? 2;
  let errors: string[] = [];
  for (let attempt = 0; attempt <= fixRounds; attempt++) {
    const response = await o.model.generate({ system, messages: [...messages] });
    messages.push({ role: 'assistant', content: response.text });
    const calls = attempt + 1;
    const block = /```json\s*\n([\s\S]*?)```/.exec(response.text);
    let json: { design?: unknown; questions?: unknown } | undefined;
    try {
      json = JSON.parse(block?.[1] ?? '') as typeof json;
    } catch {
      errors = ['Answer with one ```json block holding valid JSON.'];
    }
    if (json?.questions !== undefined && !mustDesign) {
      const read = readQuestions(json.questions);
      if (read.questions) return { kind: 'questions', questions: read.questions, calls };
      errors = read.errors;
    } else if (json?.questions !== undefined) {
      errors = ['This is the last round: write the design, not questions.'];
    } else if (json) {
      const result = validateGameDesign(json.design ?? json);
      if (result.ok) return { kind: 'design', design: result.value, calls };
      errors = result.errors;
    }
    messages.push({
      role: 'user',
      content: `That answer has problems. Fix them and answer again with the complete JSON.\n\n<errors>\n${errors.map((e) => `- ${e}`).join('\n')}\n</errors>`,
    });
  }
  return { kind: 'failed', errors, calls: fixRounds + 1 };
}
