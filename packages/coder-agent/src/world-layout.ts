/**
 * The land in a world's picture, around a flat walk-around game (`display.look.layout`; drawn by
 * the SDK's `three/surround.ts`): what is on each side (cliffs, hills, a river, the sea), the path,
 * the waterfall, and the picture's key things in their places. Without it a game set in a world
 * was a flat box with plain walls whatever the picture showed (picture match 2.4 of 10,
 * `benchmark/REPORT-looks-2026-12-21.md`). Each ready world's plan was read from its picture by
 * hand and is kept beside its look (`assets/looks/index.json`). Look only.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { GameManifest, WorldLayout } from '@sparkplay/spec';
import { GENERATED_MODELS_DIR, MODEL_PACKS_DIR } from './models.js';
import { walksAround } from './themes.js';

/** One of the picture's things: its name, and the model that draws it. */
export interface PlannedThing extends Omit<WorldLayout['things'][number], 'slot'> {
  name: string;
  /** `pack/model` from the model packs, or `generated/model` (`assets/generated/models`). */
  model: string;
}

/** A layout by the things' names, before they have slots in a game. */
export interface WorldPlan extends Omit<WorldLayout, 'things'> {
  things: PlannedThing[];
}

/** The plan of a world whose picture hasn't been read for one: its ground rolling away in hills. */
export const OPEN_HILLS: WorldPlan = { far: 'hills', left: 'hills', right: 'hills', things: [] };

/** The slot of a layout's thing: never one of the game's own. */
export const scenerySlot = (name: string) => `scenery-${name}`;

/**
 * The game with its world's land around it, or undefined where there is none to draw: only 3D
 * walk-around games on a flat floor (a land model, a shaped ground or a theme's room is its own
 * world). Each thing gets a terrain slot of its own (`attachLayout` gives it its model). A ground
 * color the kid asked for (`asked`) wins over the picture's.
 */
export function withLayout(
  manifest: GameManifest,
  plan: WorldPlan,
  asked?: string,
): { manifest: GameManifest; layout: WorldLayout } | undefined {
  if (manifest.display?.view !== '3d' || !walksAround(manifest)) return undefined;
  if (manifest.display.theme || manifest.scenes.every((s) => s.ground)) return undefined;
  const { things, ...land } = plan;
  return {
    manifest: {
      ...manifest,
      assets: {
        ...manifest.assets,
        ...Object.fromEntries(
          things.map((t) => [scenerySlot(t.name), { kind: 'terrain' as const }]),
        ),
      },
    },
    layout: {
      ...land,
      ...(asked && { land: asked }),
      things: things.map(({ name, height, at, count, color }) => ({
        slot: scenerySlot(name),
        height,
        at,
        count,
        ...(color && { color }),
      })),
    },
  };
}

/**
 * Copies the models of a layout's things into a written game (`public/models/<pack>/`, with their
 * packs' shared files) and returns their asset-pack entries. A missing model is skipped: the SDK
 * leaves that thing out.
 */
export function attachLayout(
  plan: WorldPlan,
  gameDir: string,
  dirs: { packs?: string; generated?: string } = {},
): Record<string, string> {
  const { packs = MODEL_PACKS_DIR, generated = GENERATED_MODELS_DIR } = dirs;
  const out: Record<string, string> = {};
  const copy = (from: string, to: string) => {
    if (!existsSync(from)) return false;
    mkdirSync(dirname(join(gameDir, 'public', to)), { recursive: true });
    copyFileSync(from, join(gameDir, 'public', to));
    return true;
  };
  const used = new Set<string>();
  for (const { name, model } of plan.things) {
    const [pack, id] = model.split('/') as [string, string];
    const from =
      pack === 'generated'
        ? join(generated, `${id}.glb`)
        : join(packs, pack, 'models', `${id}.glb`);
    const to = `models/${pack}/${id}.glb`;
    if (!copy(from, to)) continue;
    out[scenerySlot(name)] = to;
    used.add(pack);
  }
  for (const pack of used) {
    const catalog = join(packs, pack, 'catalog.json');
    if (!existsSync(catalog)) continue;
    const { shared = [] } = JSON.parse(readFileSync(catalog, 'utf8')) as { shared?: string[] };
    for (const file of shared)
      copy(join(packs, pack, file), `models/${pack}/${file.replace(/^models\//, '')}`);
  }
  return out;
}
