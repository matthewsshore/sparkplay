/**
 * The guaranteed version (the rescue's last step, 2026-11-27): when the full idea and the simpler
 * version both fail QA, the game is built from one of our hand-made reference games for that kind
 * of game, dressed in the kid's own hero (made models are drawn for the player), world (its look
 * and land) and title. It passes QA because the reference games do; QA still checks it, and only
 * a game that passes is ever called ready.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { saveSpecScenarios, type QaReport } from '@sparkplay/qa';
import {
  validateGameManifest,
  type GameManifest,
  type GameSpec,
  type MovementStyle,
} from '@sparkplay/spec';
import type { QaRunner } from './build-loop.js';
import { prepareLand, withGround } from './ground-layout.js';
import { withPet } from './pet.js';
import { repoRoot } from './manual.js';
import { withKidLook } from './kid-look.js';
import { withLandscape, type MadeModel } from './models.js';
import { readyWorldLook, type WorldArt } from './world-look.js';
import { writeGame } from './writer.js';

/** The reference game each kind of game is built from. */
export const TEMPLATES: Record<MovementStyle, string> = {
  platformer: 'meadow-3d',
  'top-down': 'hill-3d',
  'tap-to-move': 'hill-3d',
  'auto-runner': 'robo-rush',
  flying: 'dragon-star-dash',
};

/** The flat (2D) reference game each kind of game is built from, for a flat plan. */
export const FLAT_TEMPLATES: Record<MovementStyle, string> = {
  platformer: 'fox-forest',
  'top-down': 'bunny-garden-dash',
  'tap-to-move': 'bunny-garden-dash',
  'auto-runner': 'robo-rush',
  flying: 'dragon-star-dash',
};

export interface TemplateResult {
  ok: boolean;
  template: string;
  gameDir?: string;
  manifest?: GameManifest;
  scripts?: string;
  report?: QaReport;
}

/** The reference game's manifest and scripts, dressed with the kid's title. */
export function templateGame(spec: GameSpec): {
  template: string;
  manifest: GameManifest;
  scripts?: string;
} {
  const movement = spec.core.movement.value;
  // A kid who picked a flat game gets a flat one ("Flat, like a drawing").
  const templates = spec.flavor.view?.value === '2d' ? FLAT_TEMPLATES : TEMPLATES;
  const template = templates[movement] ?? templates.platformer;
  const dir = join(repoRoot, 'games', 'reference', template, 'src');
  const parsed = validateGameManifest(JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')));
  if (!parsed.ok) throw new Error(`The ${template} template's manifest is invalid.`);
  const scriptsFile = join(dir, 'scripts.ts');
  const title = spec.flavor.title?.value ?? parsed.value.title;
  return {
    template,
    // The reference game keeps its own view: a 2D game turned 3D has nothing to draw.
    manifest: justPlay(spec)
      ? withJustPlay({ ...parsed.value, title })
      : { ...parsed.value, title },
    ...(existsSync(scriptsFile) && { scripts: readFileSync(scriptsFile, 'utf8') }),
  };
}

const justPlay = (spec: GameSpec) => spec.core.win.value.type === 'just-play';

/**
 * A kid who picked "Just play" never gets a game to win: every level plays on with no winning
 * and no time limit (which could only lose).
 */
export function withJustPlay(manifest: GameManifest): GameManifest {
  const rules = { ...manifest.rules, win: { type: 'just-play' as const } };
  delete rules.timeLimit;
  return {
    ...manifest,
    rules,
    scenes: manifest.scenes.map((scene) => {
      const copy = { ...scene };
      delete copy.win;
      return copy;
    }),
  };
}

export async function buildFromTemplate(options: {
  spec: GameSpec;
  qa: QaRunner;
  id: string;
  root: string;
  made?: readonly MadeModel[];
  look?: WorldArt;
}): Promise<TemplateResult> {
  const { template, manifest: base, scripts } = templateGame(options.spec);
  const look = options.look ?? readyWorldLook(options.spec);
  const land = look?.land ? await prepareLand(look.land) : undefined;
  // The kid's look words win here too: the rescue's game is still the kid's game.
  const manifest = withGround(
    withLandscape(withKidLook(withPet(base, options.spec), options.spec)),
    land,
    look?.scenery,
  );
  const gameDir = writeGame(manifest, scripts, {
    id: options.id,
    root: options.root,
    ...(options.made && { made: options.made }),
    ...(look && { look }),
    ...(land && { land: land.file }),
  }).dir;
  saveSpecScenarios(gameDir, []);
  const workDir = join(options.root, '.builds', options.id, 'template');
  mkdirSync(workDir, { recursive: true });
  const { report } = await options.qa(gameDir, workDir);
  return {
    ok: report?.pass ?? false,
    template,
    gameDir,
    manifest,
    ...(scripts !== undefined && { scripts }),
    ...(report && { report }),
  };
}
