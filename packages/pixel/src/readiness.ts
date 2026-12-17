/**
 * Pixel's readiness check ("I have what I need"), run after every turn. Deterministic:
 *
 * 1. every step of the journey is answered (`journey.ts`: kind of game, look, how you win, who
 *    you are and the world from a picture, friends and dangers), then every core field is filled;
 * 2. no contradictions (a win target that isn't in the game, nothing that costs a life, ...);
 * 3. buildable with the SDK's blocks (controls that work with the movement, and nothing Pixel
 *    itself marked as unsupported).
 */
import type { GuidedAnswers } from './guided.js';
import { JOURNEY_QUESTIONS, journeyStatus } from './journey.js';
import {
  MOVEMENTS_FOR_CAMERA,
  missingCoreFields,
  type GameCamera,
  type GameSpecDraft,
} from '@sparkplay/spec';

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

/** Plain words for each camera, for the kid. */
export const CAMERA_WORDS: Record<GameCamera, string> = {
  behind: 'behind the hero',
  side: 'from the side',
  above: 'from above',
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
  /** The kid's taps and picked pictures (who you are and the world only count from a picture). */
  guided: GuidedAnswers = {},
): Readiness {
  // The journey's steps first, in order; the core fields only once they are all answered (the
  // answers fill them, `withJourneyDefaults`), so the kid is never asked a field twice.
  const steps = journeyStatus(draft, guided).filter((s) => !s.done);
  const missing =
    steps.length > 0
      ? steps.map((s) => ({ field: `journey.${s.id}`, question: JOURNEY_QUESTIONS[s.id] }))
      : missingCoreFields(draft).map((field) => ({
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
  const camera = flavor.camera?.value;
  if (camera && movement && !MOVEMENTS_FOR_CAMERA[camera].includes(movement))
    unbuildable.push(
      `Seen ${CAMERA_WORDS[camera]}, the hero can't use ${movement} movement (try ${MOVEMENTS_FOR_CAMERA[camera].join(', ')}).`,
    );
  if (camera === 'behind' && flavor.view?.value === '2d')
    unbuildable.push('Behind the hero needs the 3D look (flavor.view 3d).');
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
  say(
    'Look',
    flavor.view && { ...flavor.view, value: flavor.view.value === '3d' ? '3D' : 'Flat (2D)' },
  );
  say('Seen', flavor.camera && { ...flavor.camera, value: CAMERA_WORDS[flavor.camera.value] });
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

/** "1 star", "50 stars", "3 berries" (simple English plurals; names that end in s stay). */
export function counted(count: number, name: string): string {
  if (count === 1 || /s$/i.test(name)) return name;
  if (/[^aeiou]y$/i.test(name)) return `${name.slice(0, -1)}ies`;
  if (/(x|ch|sh)$/i.test(name)) return `${name}es`;
  return `${name}s`;
}

/** A spec value in plain words ("collect 50 star", "3 lives, lose one to storm cloud"). */
export function plain(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value))
    return value.map((v) => plain((v as { name?: string }).name ?? v)).join(', ');
  const v = (value ?? {}) as Record<string, unknown>;
  switch (v.type) {
    case 'collect':
      return `collect ${String(v.count)} ${counted(Number(v.count), String(v.target))}`;
    case 'defeat':
      return `defeat ${String(v.count)} ${counted(Number(v.count), String(v.target))}`;
    case 'reach-goal':
      return `reach the ${String(v.target)}`;
    case 'survive':
      return `survive ${String(v.seconds)} seconds`;
    case 'score':
      return `score ${String(v.points)} points`;
    case 'just-play':
      return 'just play, no winning';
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

export interface MustHave {
  /** "Hero", "Goal", "Controls", "Danger", "How you win". */
  label: string;
  /** In plain words; absent while still missing. */
  value?: string;
}

export interface PlanSummary {
  /** The seven things every game needs, in the order the game plan card shows them. */
  mustHaves: MustHave[];
  filled: number;
  /** What the kid said, as short sentences ("You play as a dragon"). */
  kidIdeas: string[];
  /** What Pixel filled in itself ("Lives: 3"), which the kid can change. */
  pixelFilled: string[];
  /** Ideas with no field yet (the spec's notes). */
  extras: string[];
}

const VERB: Record<string, string> = {
  flying: 'fly',
  platformer: 'jump',
  'top-down': 'move',
  'auto-runner': 'jump',
  'tap-to-move': 'move',
};

const short = (text: string, max = 28) => {
  const t = text.replace(/^(a|an|the)\s+/i, '').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function controlsText(draft: GameSpecDraft): string | undefined {
  const controls = draft.core.controls?.value;
  const movement = draft.core.movement?.value;
  if (!controls || !movement) return undefined;
  const how = controls === 'buttons' ? 'use buttons' : controls;
  return `${how} to ${VERB[movement] ?? 'move'}`;
}

function dangerText(draft: GameSpecDraft): string | undefined {
  const lose = draft.core.lose?.value;
  if (!lose) return undefined;
  if (lose.type === 'lives') return lose.loseLifeOn.join(', ');
  if (lose.type === 'timer') return `beat the clock (${lose.seconds}s)`;
  return "none, you can't lose";
}

/** The game plan in kid words: must-haves for the plan chips, and the ready card's two lists. */
export function planSummary(draft: GameSpecDraft): PlanSummary {
  const { core, flavor } = draft;
  const role = core.hero?.name?.value ?? core.hero?.role?.value;
  const mustHaves: MustHave[] = [
    { label: 'Hero', ...(role && { value: short(role) }) },
    { label: 'Goal', ...(core.goal && { value: short(core.goal.value, 32) }) },
    { label: 'Place', ...(flavor.setting && { value: short(flavor.setting.value) }) },
    { label: 'View', ...(flavor.camera && { value: CAMERA_WORDS[flavor.camera.value] }) },
    { label: 'Controls', ...(controlsText(draft) && { value: controlsText(draft)! }) },
    { label: 'Danger', ...(dangerText(draft) && { value: short(dangerText(draft)!, 32) }) },
    { label: 'How you win', ...(core.win && { value: plain(core.win.value) }) },
  ];
  const kidIdeas: string[] = [];
  if (core.hero?.role?.source === 'kid')
    kidIdeas.push(
      `You play as ${core.hero.role.value.replace(/^(A|An|The) /, (m) => m.toLowerCase())}`,
    );
  if (core.goal?.source === 'kid') kidIdeas.push(cap(core.goal.value));
  if (flavor.camera?.source === 'kid') kidIdeas.push(`Seen ${CAMERA_WORDS[flavor.camera.value]}`);
  if (core.controls?.source === 'kid' && controlsText(draft))
    kidIdeas.push(cap(controlsText(draft)!));
  if (core.lose?.source === 'kid' && core.lose.value.type === 'lives')
    kidIdeas.push(`${cap(core.lose.value.loseLifeOn.join(', '))} cost you a life`);
  if (core.win?.source === 'kid')
    kidIdeas.push(
      core.win.value.type === 'just-play'
        ? 'Just play, no winning'
        : `${cap(plain(core.win.value))} to win`,
    );
  for (const [label, field] of [
    ['Things to collect', flavor.collectibles],
    ['Hazards', flavor.hazards],
    ['Enemies', flavor.enemies],
    ['Music', flavor.music],
    ['Place', flavor.setting],
  ] as const)
    if (field?.source === 'kid') kidIdeas.push(`${label}: ${plain(field.value)}`);
  return {
    mustHaves,
    filled: mustHaves.filter((m) => m.value !== undefined).length,
    kidIdeas,
    // The ready card shows the few that matter most (the title is shown already; "moves by"
    // is in the controls).
    pixelFilled: assumptions(draft)
      .filter((a) => !/^(Title|Moves by|Seen):/.test(a))
      .slice(0, 4),
    extras: draft.notes.map((n) => n.value),
  };
}
