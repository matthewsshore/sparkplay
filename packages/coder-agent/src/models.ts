/**
 * 3D models for built games. A 3D game's launch gets real models from a model pack
 * (`assets/packs/<pack>/catalog.json`): each slot is matched to a model by its kind and the
 * words in its name (`gold-coin` -> the gold coin, `spikes` -> the spike trap, `ground` -> a
 * grass block). Plain code, no model calls: the same manifest always gets the same models.
 * Slots with no good match keep their placeholder shape. Sneak peeks never get models.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { GameManifest, GameSpec } from '@sparkplay/spec';
import { repoRoot } from './manual.js';

export const DEFAULT_MODEL_PACK = join(repoRoot, 'assets', 'packs', 'kenney-platformer-3d');

/** Slot kinds that can have a model. */
const MODEL_KINDS = ['hero', 'enemy', 'collectible', 'hazard', 'terrain'] as const;
type ModelKind = (typeof MODEL_KINDS)[number];

export interface ModelEntry {
  id: string;
  kinds: ModelKind[];
  words: string[];
}

export interface ModelCatalog {
  name: string;
  /** Files every game with models needs (shared texture, license), relative to the pack. */
  shared: string[];
  models: ModelEntry[];
  /** Fallbacks in order when nothing matches by name. */
  defaults: Partial<Record<ModelKind, string[]>>;
}

export function loadCatalog(packDir: string = DEFAULT_MODEL_PACK): ModelCatalog {
  return JSON.parse(readFileSync(join(packDir, 'catalog.json'), 'utf8')) as ModelCatalog;
}

/** Lowercase words in a name, with simple plurals made singular ("gold-coins" -> gold, coin). */
export function wordsOf(name: string): string[] {
  return name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

const isCharacter = (id: string) => id.startsWith('character-');

/**
 * Picks a model for each slot that can have one: slot id -> model id. Characters are never
 * shared between the hero and enemies, so kids can tell them apart.
 */
export function pickModels(manifest: GameManifest, catalog: ModelCatalog): Record<string, string> {
  const picks: Record<string, string> = {};
  const usedCharacters = new Set<string>();
  // The hero first, so enemies get different characters.
  const slots = Object.entries(manifest.assets)
    .filter((e): e is [string, (typeof e)[1] & { kind: ModelKind }] =>
      (MODEL_KINDS as readonly string[]).includes(e[1].kind),
    )
    .sort(([, a], [, b]) => Number(b.kind === 'hero') - Number(a.kind === 'hero'));
  for (const [slot, def] of slots) {
    const users = Object.entries(manifest.entities).filter(([, e]) => e.asset === slot);
    const words = new Set([slot, ...users.map(([id]) => id)].flatMap(wordsOf));
    const candidates = catalog.models.filter(
      (m) => m.kinds.includes(def.kind) && !(isCharacter(m.id) && usedCharacters.has(m.id)),
    );
    let best: ModelEntry | undefined;
    let bestScore = 0;
    for (const model of candidates) {
      const score = model.words.filter((w) => words.has(w)).length;
      if (score > bestScore) {
        best = model;
        bestScore = score;
      }
    }
    let pick = best?.id;
    if (!pick && def.kind === 'terrain') {
      // One-way platforms look like platforms; other ground like ground.
      const oneWay = users.some(([, e]) =>
        e.behaviors.some((b) => b.type === 'solid' && 'oneWay' in b && b.oneWay === true),
      );
      pick = oneWay && catalog.models.some((m) => m.id === 'platform') ? 'platform' : undefined;
    }
    pick ??= (catalog.defaults[def.kind] ?? []).find(
      (id) => !(isCharacter(id) && usedCharacters.has(id)),
    );
    if (!pick) continue; // Keeps its placeholder shape.
    picks[slot] = pick;
    if (isCharacter(pick)) usedCharacters.add(pick);
  }
  return picks;
}

/**
 * Copies the picked models (and the pack's shared files) into a game folder's `public/models`
 * and returns the asset pack entries for them (slot id -> relative URL).
 */
export function attachModels(
  manifest: GameManifest,
  gameDir: string,
  packDir: string = DEFAULT_MODEL_PACK,
): Record<string, string> {
  if (!existsSync(join(packDir, 'catalog.json'))) return {};
  const catalog = loadCatalog(packDir);
  const picks = pickModels(manifest, catalog);
  if (Object.keys(picks).length === 0) return {};
  const out = join(gameDir, 'public');
  const copy = (rel: string, to = rel) => {
    mkdirSync(dirname(join(out, to)), { recursive: true });
    copyFileSync(join(packDir, rel), join(out, to));
  };
  for (const file of catalog.shared)
    copy(file, file.startsWith('models/') ? file : join('models', file));
  const pack: Record<string, string> = {};
  for (const [slot, id] of Object.entries(picks)) {
    copy(join('models', `${id}.glb`));
    pack[slot] = `models/${id}.glb`;
  }
  return pack;
}

/**
 * The game drawn the way the plan says (`flavor.view`): the platform sets `display.view` rather
 * than trusting the coder to copy it. A plan without a look leaves the manifest as written.
 */
export function withSpecView(manifest: GameManifest, spec: GameSpec | undefined): GameManifest {
  const view = spec?.flavor.view?.value;
  if (!view || manifest.display?.view === view) return manifest;
  return { ...manifest, display: { ...manifest.display, view } };
}
