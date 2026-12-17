/**
 * The Game Director in the app: after the plan is ready ("Looks good!"), the Director reads it
 * and either asks the kid one to three questions (tap cards) or writes the game design the
 * builder follows. The game card then shows the design's idea with "Build my game!".
 *
 * The real Director (`@sparkplay/coder-agent`, Claude) runs with the real builder
 * (`SPARKPLAY_BUILDER=real` and a key); otherwise a scripted stand-in asks one question and
 * sketches a design in plain code, so the flow can be tried and tested for free.
 */
import { createHash } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { DirectorAnswer, DirectorQuestion, DirectorResult } from '@sparkplay/coder-agent';
import { KID_WORDS_MAX, removePersonalInfo, type PixelState } from '@sparkplay/pixel';
import {
  GAME_DESIGN_VERSION,
  validateGameDesign,
  type GameDesign,
  type GameSpec,
} from '@sparkplay/spec';
import { chooseBuilder } from '@/builds';
import type { Db } from '@/db/client';
import { conversations } from '@/db/schema';
import type { Kid } from '@/family/family';
import { singleton } from '@/singleton';
import { getDesign, saveDesign, type Game } from './games';

/** Where the Director is for a game, kept with the design conversation. */
export interface DirectorState {
  /** The plan it read; a changed plan makes it read again. */
  planKey: string;
  round: number;
  /** Questions waiting for the kid's answers. */
  questions?: DirectorQuestion[];
  answers: DirectorAnswer[];
  design?: GameDesign;
  /** Why it couldn't design (the game is then built from the plan alone). */
  failed?: string;
  costUsd: number;
}

export type DesignState = PixelState & { director?: DirectorState };

export interface Director {
  direct(input: {
    spec: GameSpec;
    age: number;
    kidMessages: string[];
    answers: DirectorAnswer[];
    round: number;
    maxRounds: number;
  }): Promise<DirectorResult & { costUsd?: number }>;
}

/** Rounds of questions before the Director must design. */
export const DIRECTOR_ROUNDS = 2;

export function planKey(spec: GameSpec): string {
  return createHash('sha256').update(JSON.stringify(spec)).digest('hex').slice(0, 16);
}

/** The Director's state for this plan, or undefined if it hasn't read this plan. */
export function directorFor(state: DesignState, spec: GameSpec | undefined) {
  const director = state.director;
  return spec && director?.planKey === planKey(spec) ? director : undefined;
}

/** The app's Director: Claude with the real builder, else the scripted stand-in. */
export function getDirector(): Promise<Director> {
  return singleton('director', async () => {
    if (chooseBuilder().name !== 'real') return devDirector();
    const [{ directGame }, { AnthropicModelClient, trackCost }] = await Promise.all([
      import(/* turbopackIgnore: true */ '@sparkplay/coder-agent'),
      import(/* turbopackIgnore: true */ '@sparkplay/model'),
    ]);
    const client = new AnthropicModelClient();
    const director: Director = {
      async direct(input) {
        const model = trackCost(client);
        const result = await directGame({ ...input, model });
        return { ...result, costUsd: model.costUsd };
      },
    };
    return director;
  });
}

/**
 * Runs the Director on the game's ready plan: the first round, or the next one with the kid's
 * answer to its questions. Returns an error for the kid, if any.
 */
export async function runDirector(
  db: Db,
  kid: Kid,
  game: Game,
  director: Director,
  answer?: string,
): Promise<{ error?: string }> {
  if (game.status === 'launched') return { error: 'This game is already built.' };
  const design = await getDesign(db, game);
  if (!design?.spec) return { error: 'Pixel needs a bit more before it can build.' };
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.gameId, game.id), eq(conversations.phase, 'design')));
  if (!conversation) return { error: 'This game has no conversation.' };
  const before = conversation.state as DesignState;
  const key = planKey(design.spec);
  const current = directorFor(before, design.spec);
  if (current?.design || current?.failed) return {};

  const answers = [...(current?.answers ?? [])];
  if (current?.questions?.length) {
    const said = removePersonalInfo((answer ?? '').trim().slice(0, KID_WORDS_MAX)).text;
    if (!said) return { error: 'Pick an answer first!' };
    // One answer covers the first question; the rest are left to the Director.
    answers.push({ question: current.questions[0]!.question, answer: said });
  }
  const round = (current?.round ?? 0) + 1;
  let result: DirectorResult & { costUsd?: number };
  try {
    result = await director.direct({
      spec: design.spec,
      age: before.age,
      kidMessages: before.messages.filter((m) => m.from === 'kid').map((m) => m.text),
      answers,
      round,
      maxRounds: DIRECTOR_ROUNDS,
    });
  } catch (error) {
    result = { kind: 'failed', errors: [(error as Error).message], calls: 0 };
  }
  const state: DirectorState = {
    planKey: key,
    round,
    answers,
    costUsd: (current?.costUsd ?? 0) + (result.costUsd ?? 0),
    ...(result.kind === 'questions' && { questions: result.questions.slice(0, 3) }),
    ...(result.kind === 'design' && { design: result.design }),
    ...(result.kind === 'failed' && { failed: result.errors.slice(0, 3).join('; ') }),
  };
  const after: DesignState = { ...before, director: state };
  await saveDesign(db, kid, game, conversation.id, before, after, {
    costUsd: result.costUsd ?? 0,
    spentBy: 'director',
  });
  return {};
}

// ---------- The scripted stand-in ----------

const kebab = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'thing';

/**
 * A plain-code design from a plan (the stand-in's; real designs come from the Director): one
 * level with the plan's things, its win and lose rules, and the win as a promise.
 */
export function sketchDesign(spec: GameSpec, difficulty: 'easy' | 'medium' | 'hard'): GameDesign {
  const { core, flavor } = spec;
  const heroId = kebab(core.hero.role.value.replace(/^(a|an|the)\s+/i, ''));
  const things: GameDesign['things'] = [];
  const add = (thing: GameDesign['things'][number]) => {
    if (thing.id !== heroId && !things.some((t) => t.id === thing.id)) things.push(thing);
  };
  for (const c of flavor.collectibles?.value ?? [])
    add({
      id: kebab(c.name),
      role: 'collectible',
      description: c.name,
      behavior: 'still',
      size: 'small',
    });
  for (const h of flavor.hazards?.value ?? [])
    add({
      id: kebab(h.name),
      role: 'hazard',
      description: h.name,
      behavior: 'still',
      size: 'medium',
    });
  for (const e of flavor.enemies?.value ?? [])
    add({
      id: kebab(e.name),
      role: 'enemy',
      description: e.name,
      behavior: e.behavior === 'chase' ? 'chase' : 'patrol',
      size: 'medium',
    });
  for (const p of flavor.powerUps?.value ?? [])
    add({
      id: kebab(p.name),
      role: 'power-up',
      description: p.name,
      behavior: 'still',
      effect: p.effect,
      size: 'small',
    });
  const win = core.win.value;
  const named = 'target' in win ? win.target : undefined;
  const target = named ? kebab(named) : undefined;
  if (named && target && win.type === 'reach-goal')
    add({ id: target, role: 'goal', description: named, behavior: 'still', size: 'medium' });
  if (named && target && win.type !== 'reach-goal')
    add({
      id: target,
      role: win.type === 'defeat' ? 'enemy' : 'collectible',
      description: named,
      behavior: 'still',
      size: 'small',
    });
  if (things.length === 0)
    add({
      id: 'flower',
      role: 'scenery',
      description: 'flowers',
      behavior: 'still',
      size: 'small',
    });
  const ruleWin = target ? { ...win, target } : win;
  const lose = core.lose.value;
  const ruleLose =
    lose.type === 'lives' ? { ...lose, loseLifeOn: lose.loseLifeOn.map(kebab) } : lose;
  const counts: Record<string, number> = {};
  for (const t of things)
    counts[t.id] =
      t.role === 'collectible'
        ? Math.max(win.type === 'collect' ? win.count : 0, 5)
        : t.role === 'goal'
          ? 1
          : 3;
  const camera = flavor.camera?.value ?? 'side';
  const design: GameDesign = {
    designVersion: GAME_DESIGN_VERSION,
    concept:
      `${core.hero.role.value.charAt(0).toUpperCase()}${core.hero.role.value.slice(1)}: ${core.goal.value}.`.slice(
        0,
        300,
      ),
    look: { view: '3d', camera, mood: 'bright', ground: 'ground' },
    hero: {
      id: heroId,
      description: core.hero.role.value,
      movement: core.movement.value,
      controls: core.controls.value,
      speed: 'normal',
    },
    things,
    rules: { win: ruleWin, lose: ruleLose, spawning: [] },
    levels: [
      {
        name: 'level-one',
        layout: 'Things spread out along the way, the goal at the end.',
        counts,
        difficulty,
      },
    ],
    customRules: [],
    promises: [
      {
        kind: 'win',
        text: (win.type === 'just-play'
          ? `No winning, it keeps going: ${core.goal.value}`
          : `Winning: ${core.goal.value}`
        ).slice(0, 300),
      },
    ],
    notPossible: [],
  };
  const checked = validateGameDesign(design);
  if (!checked.ok) throw new Error(`The sketch design is invalid: ${checked.errors.join('; ')}`);
  return checked.value;
}

const TRICKY = ['Nice and easy', 'Just right', 'Super tricky'];

/** The stand-in: asks how tricky it should be, then sketches the design. */
export function devDirector(): Director {
  return {
    direct({ spec, answers, round, maxRounds }) {
      if (round < maxRounds && answers.length === 0)
        return Promise.resolve({
          kind: 'questions',
          calls: 0,
          questions: [
            { question: 'How tricky should your game be?', choices: TRICKY, about: 'difficulty' },
          ],
        });
      const said = answers[0]?.answer ?? '';
      const difficulty = said === TRICKY[0] ? 'easy' : said === TRICKY[2] ? 'hard' : 'medium';
      return Promise.resolve({ kind: 'design', calls: 0, design: sketchDesign(spec, difficulty) });
    },
  };
}
