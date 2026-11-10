/**
 * Edit classification and drift: how far a changed spec is from the spec at launch.
 *
 * - `new-game`: the locked core changed (the hero's role, the goal, movement, controls, the kind
 *   of win or lose), or the game drifted too far from its launch spec.
 * - `extension`: new things that use existing mechanics (enemies, items, hazards, power-ups,
 *   levels). Likely premium.
 * - `minor`: tweaks (names, looks, art style, music, difficulty, counts like lives or seconds).
 *
 * Drift is always measured against the spec at launch, not the previous version, so many small
 * edits can't add up to a different game.
 */
import type { GameSpec } from './game-spec.js';

export type EditCategory = 'minor' | 'extension' | 'new-game';

export interface SpecChange {
  /** Spec path, e.g. `core.movement` or `flavor.enemies`. */
  path: string;
  category: EditCategory;
  /** Plain words, e.g. "movement: flying -> platformer". */
  description: string;
}

/** Drift at or above this (0..1) makes an edit a new game. */
export const DRIFT_NEW_GAME = 0.5;

/** How much each part of the spec counts toward drift (the locked core counts in full). */
export const DRIFT_WEIGHTS = {
  'core.hero.name': 0.5,
  'core.hero.look': 1,
  'core.win': 1,
  'core.lose': 1,
  'flavor.title': 0.5,
  'flavor.setting': 2,
  'flavor.artStyle': 1,
  'flavor.music': 0.5,
  'flavor.difficulty': 0.5,
  'flavor.collectibles': 2,
  'flavor.hazards': 2,
  'flavor.enemies': 2,
  'flavor.powerUps': 1,
  'flavor.levels': 1,
} as const;

const TOTAL_WEIGHT = Object.values(DRIFT_WEIGHTS).reduce((a, b) => a + b, 0);

/** JSON with object keys sorted, so the same value written in another key order compares equal. */
const stable = (v: unknown): string =>
  JSON.stringify(v, (_key, value: unknown) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
        )
      : value,
  );
const same = (a: unknown, b: unknown) => stable(a) === stable(b);
const show = (v: unknown) =>
  v === undefined ? '(none)' : typeof v === 'string' ? v : JSON.stringify(v);
const names = (list: readonly { name: string }[] | undefined) =>
  new Set((list ?? []).map((i) => i.name.trim().toLowerCase()));

/** How different two named lists are, 0..1 (1 - shared names / all names). */
function listDistance(a: readonly { name: string }[] | undefined, b: typeof a): number {
  const x = names(a);
  const y = names(b);
  const all = new Set([...x, ...y]);
  if (all.size === 0) return 0;
  const shared = [...x].filter((n) => y.has(n)).length;
  // Same names with different details (points, behavior) count a little.
  const detail = shared === all.size && !same(a, b) ? 0.25 : 0;
  return Math.max(1 - shared / all.size, detail);
}

/** Every change from `before` to `after`, each with its category. */
export function specChanges(before: GameSpec, after: GameSpec): SpecChange[] {
  const out: SpecChange[] = [];
  const add = (path: string, category: EditCategory, description: string) =>
    out.push({ path, category, description });
  const b = before.core;
  const a = after.core;

  // Locked core: any change is a new game.
  if (!same(b.hero.role.value, a.hero.role.value))
    add('core.hero.role', 'new-game', `hero: "${b.hero.role.value}" -> "${a.hero.role.value}"`);
  if (!same(b.goal.value, a.goal.value))
    add('core.goal', 'new-game', `goal: "${b.goal.value}" -> "${a.goal.value}"`);
  if (b.movement.value !== a.movement.value)
    add('core.movement', 'new-game', `movement: ${b.movement.value} -> ${a.movement.value}`);
  if (b.controls.value !== a.controls.value)
    add('core.controls', 'new-game', `controls: ${b.controls.value} -> ${a.controls.value}`);

  // Win and lose: the kind is locked; counts are tweaks; a new target is an extension.
  const bw = b.win.value;
  const aw = a.win.value;
  if (bw.type !== aw.type) add('core.win', 'new-game', `win: ${bw.type} -> ${aw.type}`);
  else if (!same(bw, aw)) {
    const target = (w: typeof bw) => ('target' in w ? w.target : undefined);
    add(
      'core.win',
      target(bw) === target(aw) ? 'minor' : 'extension',
      `win: ${show(bw)} -> ${show(aw)}`,
    );
  }
  const bl = b.lose.value;
  const al = a.lose.value;
  if (bl.type !== al.type) add('core.lose', 'new-game', `lose: ${bl.type} -> ${al.type}`);
  else if (!same(bl, al)) {
    const onlyCount =
      bl.type === 'lives' && al.type === 'lives' && same(bl.loseLifeOn, al.loseLifeOn);
    add(
      'core.lose',
      bl.type === 'lives' && !onlyCount ? 'extension' : 'minor',
      `lose: ${show(bl)} -> ${show(al)}`,
    );
  }

  // Tweaks.
  for (const key of ['name', 'look'] as const) {
    const x = b.hero[key]?.value;
    const y = a.hero[key]?.value;
    if (!same(x, y)) add(`core.hero.${key}`, 'minor', `hero ${key}: ${show(x)} -> ${show(y)}`);
  }
  for (const key of ['title', 'setting', 'artStyle', 'music', 'difficulty'] as const) {
    const x = before.flavor[key]?.value;
    const y = after.flavor[key]?.value;
    if (!same(x, y)) add(`flavor.${key}`, 'minor', `${key}: ${show(x)} -> ${show(y)}`);
  }

  // Lists: new names are extensions; removing, renaming one-for-one or changing details is minor.
  for (const key of ['collectibles', 'hazards', 'enemies', 'powerUps'] as const) {
    const x = before.flavor[key]?.value as { name: string }[] | undefined;
    const y = after.flavor[key]?.value as { name: string }[] | undefined;
    if (same(x, y)) continue;
    const added = [...names(y)].filter((n) => !names(x).has(n));
    const removed = [...names(x)].filter((n) => !names(y).has(n));
    const grows = added.length > removed.length;
    add(
      `flavor.${key}`,
      grows ? 'extension' : 'minor',
      `${key}: ${added.length ? `added ${added.join(', ')}` : ''}${added.length && removed.length ? '; ' : ''}${removed.length ? `removed ${removed.join(', ')}` : ''}${!added.length && !removed.length ? 'details changed' : ''}`,
    );
  }
  const lx = before.flavor.levels?.value;
  const ly = after.flavor.levels?.value;
  if (!same(lx, ly))
    add(
      'flavor.levels',
      (ly?.count ?? 1) > (lx?.count ?? 1) ? 'extension' : 'minor',
      `levels: ${show(lx)} -> ${show(ly)}`,
    );
  return out;
}

/**
 * How far `current` has drifted from `launch`, 0..1. Any change to the locked core is 1;
 * otherwise each part counts by its weight and by how much it changed.
 */
export function specDrift(launch: GameSpec, current: GameSpec): number {
  const changes = specChanges(launch, current);
  if (changes.some((c) => c.category === 'new-game')) return 1;
  let sum = 0;
  for (const change of changes) {
    const weight = DRIFT_WEIGHTS[change.path as keyof typeof DRIFT_WEIGHTS] ?? 0;
    const key = change.path.split('.')[1] as 'collectibles' | 'hazards' | 'enemies' | 'powerUps';
    const amount = ['collectibles', 'hazards', 'enemies', 'powerUps'].includes(key)
      ? listDistance(launch.flavor[key]?.value, current.flavor[key]?.value)
      : 1;
    sum += weight * amount;
  }
  return Math.min(1, sum / TOTAL_WEIGHT);
}

const RANK: Record<EditCategory, number> = { minor: 0, extension: 1, 'new-game': 2 };

export interface EditClassification {
  category: EditCategory;
  /** Changes this edit makes (previous version -> proposed). */
  changes: SpecChange[];
  /** Drift of the proposed spec from the launch spec, 0..1. */
  drift: number;
  /** Plain-words reasons for the category. */
  reasons: string[];
}

/**
 * Classifies an edit: the changes from the current version to the proposed one decide the
 * category, and drift from the launch spec can raise it to a new game.
 */
export function classifyEdit(
  launch: GameSpec,
  current: GameSpec,
  proposed: GameSpec,
): EditClassification {
  const changes = specChanges(current, proposed);
  const drift = specDrift(launch, proposed);
  let category: EditCategory = 'minor';
  for (const c of changes) if (RANK[c.category] > RANK[category]) category = c.category;
  const reasons = changes.filter((c) => c.category === category).map((c) => c.description);
  if (category !== 'new-game' && drift >= DRIFT_NEW_GAME) {
    category = 'new-game';
    reasons.unshift(
      `Too different from the launched game (drift ${drift.toFixed(2)}, limit ${DRIFT_NEW_GAME}).`,
    );
  }
  if (changes.length === 0) reasons.push('Nothing in the spec changes.');
  return { category, changes, drift, reasons };
}
