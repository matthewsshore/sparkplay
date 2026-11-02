/**
 * Pixel's readiness check ("I have what I need"), run after every turn. Deterministic:
 *
 * 1. every core field is filled;
 * 2. no contradictions (a win target that isn't in the game, nothing that costs a life, ...);
 * 3. buildable with the SDK's blocks (controls that work with the movement, and nothing Pixel
 *    itself marked as unsupported).
 */
import { missingCoreFields, type GameSpecDraft } from '@sparkplay/spec';

export interface Readiness {
  ready: boolean;
  /** Core fields still missing, as plain questions Pixel can ask. */
  missing: { field: string; question: string }[];
  contradictions: string[];
  unbuildable: string[];
}

const QUESTIONS: Record<string, string> = {
  'core.hero.role': 'Who is the hero, and what do they do?',
  'core.goal': 'What is the main thing you do in the game?',
  'core.movement':
    'How does the hero move: fly, jump, run on its own, walk around, or go where you tap?',
  'core.controls': 'How do you control it: tap, swipe, tilt, drag, or buttons?',
  'core.win': 'How do you win?',
  'core.lose': 'How do you lose, or can you never lose?',
};

/** Controls that work with each movement block. */
export const CONTROLS_FOR: Record<string, readonly string[]> = {
  flying: ['tap', 'tilt', 'buttons', 'swipe', 'drag'],
  platformer: ['buttons', 'tap', 'swipe', 'drag'],
  'top-down': ['drag', 'tilt', 'buttons', 'swipe', 'tap'],
  'auto-runner': ['tap', 'swipe', 'buttons'],
  'tap-to-move': ['tap', 'drag'],
};

const norm = (s: string) => s.trim().toLowerCase();
const names = (list: readonly { name: string }[] | undefined) =>
  (list ?? []).map((i) => norm(i.name));

export function checkReadiness(
  draft: GameSpecDraft,
  /** Ideas Pixel flagged as beyond the SDK's blocks and hasn't resolved with the kid. */
  unsupported: readonly string[] = [],
): Readiness {
  const missing = missingCoreFields(draft).map((field) => ({
    field,
    question: QUESTIONS[field] ?? `Tell me about ${field}.`,
  }));
  const contradictions: string[] = [];
  const { core, flavor } = draft;
  const win = core.win?.value;
  const lose = core.lose?.value;
  const collectibles = names(flavor.collectibles?.value);
  const enemies = names(flavor.enemies?.value);
  const hazards = names(flavor.hazards?.value);

  if (win?.type === 'collect' && flavor.collectibles && !collectibles.includes(norm(win.target)))
    contradictions.push(
      `You win by collecting "${win.target}", but there are no "${win.target}" in the game.`,
    );
  if (win?.type === 'defeat' && !enemies.includes(norm(win.target)))
    contradictions.push(
      `You win by defeating "${win.target}", but there is no enemy called "${win.target}".`,
    );
  if (lose?.type === 'lives') {
    const dangers = [...enemies, ...hazards];
    const unknown = lose.loseLifeOn.filter((n) => !dangers.includes(norm(n)));
    if ((flavor.enemies || flavor.hazards) && unknown.length > 0)
      contradictions.push(
        `You lose a life to ${unknown.map((n) => `"${n}"`).join(', ')}, but that isn't an enemy or hazard in the game.`,
      );
  }
  if (win?.type === 'survive' && lose?.type === 'none')
    contradictions.push(
      'You win by surviving, but nothing can make you lose, so there is nothing to survive.',
    );
  if (win?.type === 'survive' && lose?.type === 'timer' && lose.seconds <= win.seconds)
    contradictions.push(
      `You must survive ${win.seconds} seconds, but time runs out after ${lose.seconds}.`,
    );

  const unbuildable: string[] = [];
  const movement = core.movement?.value;
  const controls = core.controls?.value;
  if (movement && controls && !CONTROLS_FOR[movement]?.includes(controls))
    unbuildable.push(
      `"${controls}" controls don't work with ${movement} movement (try ${CONTROLS_FOR[movement]!.join(', ')}).`,
    );
  unbuildable.push(...unsupported.map((u) => `Not possible yet: ${u}`));

  return {
    ready: missing.length === 0 && contradictions.length === 0 && unbuildable.length === 0,
    missing,
    contradictions,
    unbuildable,
  };
}

/** Everything Pixel filled in itself (`source: "assumed"`), in plain words for the kid. */
export function assumptions(draft: GameSpecDraft): string[] {
  const out: string[] = [];
  const say = (label: string, field: { value: unknown; source: string } | undefined) => {
    if (field?.source === 'assumed') out.push(`${label}: ${plain(field.value)}`);
  };
  const { core, flavor } = draft;
  say('Hero', core.hero?.role);
  say("Hero's name", core.hero?.name);
  say('Looks', core.hero?.look);
  say('Goal', core.goal);
  say('Moves by', core.movement);
  say('Controls', core.controls);
  say('Win', core.win);
  say('Lose', core.lose);
  say('Title', flavor.title);
  say('Place', flavor.setting);
  say('Art', flavor.artStyle);
  say('Music', flavor.music);
  say('Difficulty', flavor.difficulty);
  say('Things to collect', flavor.collectibles);
  say('Hazards', flavor.hazards);
  say('Enemies', flavor.enemies);
  say('Power-ups', flavor.powerUps);
  say('Levels', flavor.levels);
  return out;
}

/** A spec value in plain words ("collect 50 star", "3 lives, lose one to storm cloud"). */
export function plain(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value))
    return value.map((v) => plain((v as { name?: string }).name ?? v)).join(', ');
  const v = (value ?? {}) as Record<string, unknown>;
  switch (v.type) {
    case 'collect':
      return `collect ${String(v.count)} ${String(v.target)}`;
    case 'defeat':
      return `defeat ${String(v.count)} ${String(v.target)}`;
    case 'reach-goal':
      return `reach the ${String(v.target)}`;
    case 'survive':
      return `survive ${String(v.seconds)} seconds`;
    case 'score':
      return `score ${String(v.points)} points`;
    case 'lives':
      return `${String(v.lives)} lives, lose one to ${(v.loseLifeOn as string[]).join(', ')}`;
    case 'timer':
      return `time runs out after ${String(v.seconds)} seconds`;
    case 'none':
      return "you can't lose";
  }
  if ('count' in v)
    return `${String(v.count)} levels${typeof v.progression === 'string' ? ` (${v.progression})` : ''}`;
  return JSON.stringify(value);
}
