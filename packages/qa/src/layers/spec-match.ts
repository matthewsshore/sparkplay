/**
 * QA layer 5, spec match. In QA itself (offline, deterministic):
 *
 * - things the kid must see (the player, collectibles, hazards, enemies, the win target) need a
 *   picture: an entity without an asset slot is invisible;
 * - checkpoint screenshots (start, mid-play, end) must not be blank, and the player must stand
 *   out from what's behind it.
 *
 * The checkpoints are saved (`checkpoints/*.png` + `checkpoints.json`) for the vision judge
 * (`judgeSpecMatch`), which runs outside the sandbox because it needs a model. The checks read
 * QA's fast frames; the saved pictures are drawn the way a kid's device draws them (full
 * resolution, shadows, glow), so the judge doesn't score QA's renderer.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser } from 'playwright';
import type { GameManifest } from '@sparkplay/spec';
import { runBot, type BotOptions } from '../bots/browser-bot.js';
import { runCheatWin } from '../bots/cheat-page-bot.js';
import { screenStats, type ScreenStats } from '../bots/screen-stats.js';
import { openGame, testBuild } from '../browser-session.js';
import { gameRoles } from '../game-roles.js';
import type { QaFailure } from '../report.js';
import { cheatPlan } from './fairness.js';
import type { Layer, QaContext } from './layer.js';

/**
 * A screen with more than this share in one colour, and almost no colours, is blank. (Flat
 * placeholder backgrounds are legitimately ~99% one colour; HUD text alone adds dozens of
 * colours, so a blank screen is judged by both.)
 */
export const BLANK_SHARE = 0.995;
export const BLANK_COLORS = 12;
/**
 * The player (or the things on screen) can't be seen if less than this share of its inner box
 * differs from the background.
 */
export const MIN_CONTRAST = 0.15;

const fail = (
  severity: QaFailure['severity'],
  message: string,
  suspectedArea: string,
  screenshots?: string[],
): QaFailure => ({
  layer: 'spec-match',
  severity,
  message,
  suspectedArea,
  ...(screenshots && { screenshots }),
});

/** Entities a kid has to see, that have no picture. */
export function invisibleEntities(manifest: GameManifest): QaFailure[] {
  const win = [manifest.rules.win, ...manifest.scenes.map((s) => s.win)].flatMap((w) =>
    w && 'entity' in w ? [w.entity] : [],
  );
  const seen = [
    'collectible',
    'hazard',
    'chase',
    'patrol',
    'shoot',
    'power-up',
    'defeatable',
    'follow',
  ];
  return Object.entries(manifest.entities)
    .filter(
      ([id, e]) =>
        e.asset === undefined &&
        (id === manifest.player ||
          win.includes(id) ||
          e.behaviors.some((b) => seen.includes(b.type))),
    )
    .map(([id]) =>
      fail(
        id === manifest.player ? 'blocker' : 'major',
        `"${id}" has no picture, so ${id === manifest.player ? 'the player is invisible' : 'it is invisible'}. Give it an asset slot.`,
        `src/manifest.json (entities.${id}.asset)`,
      ),
    );
}

export interface Checkpoint {
  name: string;
  file: string;
  step: number;
  sceneId: string;
  status: string;
  dominantShare: number;
  colors: number;
  playerContrast: number | null;
  thingsContrast: number | null;
}

export async function specMatch(
  context: QaContext,
  browser?: Browser,
): Promise<{ failures: QaFailure[]; note: string; checkpoints: Checkpoint[] }> {
  const manifest = context.manifest;
  if (!manifest) return { failures: [], note: 'no manifest', checkpoints: [] };
  const failures = invisibleEntities(manifest);
  const dir = join(context.workDir, 'checkpoints');
  mkdirSync(dir, { recursive: true });
  const session = await openGame(context, browser);
  const checkpoints: Checkpoint[] = [];
  try {
    if (!session.started) return { failures, note: "the game didn't start", checkpoints };
    const page = session.page;
    // What a kid must see. Not the ground: in a level built of ground tiles it's most of what's on
    // screen, and it is the most common color.
    const visible = Object.entries(manifest.entities)
      .filter(([, e]) => e.asset !== undefined && manifest.assets[e.asset]?.kind !== 'terrain')
      .map(([id]) => id);
    const threeD = manifest.display?.view === '3d';
    const shoot = async (name: string) => {
      let stats: ScreenStats = await page.evaluate(screenStats, visible);
      // A game still loading its pictures and sounds shows a blank screen for a moment (game
      // time is stopped, so waiting changes nothing else): give it a few seconds to draw.
      for (
        let wait = 0;
        wait < 10 && stats.dominantShare > BLANK_SHARE && stats.colors <= BLANK_COLORS;
        wait++
      ) {
        await page.waitForTimeout(300);
        stats = await page.evaluate(screenStats, visible);
      }
      // The checks above read QA's own fast frame; the saved picture, which the vision judge
      // and picture match score, is the same moment drawn the way a kid's device draws it (a 3D
      // game draws plainer without a GPU; a 2D game draws the same either way).
      const full = threeD
        ? await page.evaluate(() => window.__spark.screenshot({ full: true }))
        : stats.dataUrl;
      const file = join(dir, `${name}.png`);
      writeFileSync(file, Buffer.from(full.replace(/^data:image\/png;base64,/, ''), 'base64'));
      const checkpoint: Checkpoint = {
        name,
        file,
        step: stats.step,
        sceneId: stats.sceneId,
        status: stats.status,
        dominantShare: stats.dominantShare,
        colors: stats.colors,
        playerContrast: stats.playerContrast,
        thingsContrast: stats.thingsContrast,
      };
      checkpoints.push(checkpoint);
      return checkpoint;
    };
    // Start: just after the scene begins.
    await page.evaluate(() => {
      const spark = window.__spark;
      spark.setTimeScale(0);
      spark.restart(1);
      spark.sendInput({});
      spark.step(30);
    });
    await shoot('start');
    // Mid-play: the generic bot plays (invincible) for a few seconds.
    const roles = gameRoles(manifest);
    const botOptions: BotOptions = {
      style: roles.movement ?? 'idle',
      seed: 1,
      seconds: 5,
      invincible: true,
      roles,
    };
    await page.evaluate(runBot, botOptions);
    await shoot('playing');
    // End: the cheats-on bot plays to the end (the win screen, if it can win).
    await page.evaluate(runCheatWin, { ...cheatPlan(manifest), maxSeconds: 120 });
    await shoot('end');

    const blank = checkpoints.filter(
      (c) => c.dominantShare > BLANK_SHARE && c.colors <= BLANK_COLORS,
    );
    if (blank.length > 0) {
      failures.push(
        fail(
          'blocker',
          `The screen is blank at ${blank.map((c) => `"${c.name}"`).join(', ')}: ${(blank[0]!.dominantShare * 100).toFixed(1)}% of it is one colour.`,
          'src/manifest.json (assets)',
          blank.map((c) => c.file),
        ),
      );
    }
    // Judged while playing (win and lose screens cover the game).
    const playing = checkpoints.filter((c) => c.status === 'playing');
    const low = (value: number | null) => value !== null && value < MIN_CONTRAST;
    if (blank.length === 0 && playing.length > 0 && playing.every((c) => low(c.playerContrast))) {
      failures.push(
        fail(
          'major',
          `The player can't be seen: it looks the same as what's behind it (${((playing[0]!.playerContrast ?? 0) * 100).toFixed(0)}% of it stands out). Give it a picture or colour that contrasts with the background.`,
          `src/manifest.json (entities.${manifest.player}.asset, assets)`,
          playing.map((c) => c.file),
        ),
      );
    }
    if (blank.length === 0 && playing.length > 0 && playing.every((c) => low(c.thingsContrast))) {
      failures.push(
        fail(
          'major',
          `The things on screen can't be seen: they look the same as the background (${((playing[0]!.thingsContrast ?? 0) * 100).toFixed(0)}% of them stands out). Use colours that contrast with the background.`,
          'src/manifest.json (assets)',
          playing.map((c) => c.file),
        ),
      );
    }
    writeFileSync(join(context.workDir, 'checkpoints.json'), JSON.stringify(checkpoints, null, 2));
    const note = checkpoints
      .map(
        (c) =>
          `${c.name}: ${(c.dominantShare * 100).toFixed(0)}% one colour, player ${c.playerContrast === null ? '-' : `${(c.playerContrast * 100).toFixed(0)}%`}, things ${c.thingsContrast === null ? '-' : `${(c.thingsContrast * 100).toFixed(0)}%`}`,
      )
      .join('; ');
    return { failures, note, checkpoints };
  } finally {
    await session.close();
  }
}

export const specMatchLayer: Layer = {
  name: 'spec-match',
  // Needs nothing from play or fairness, and is timed in game time: it runs alongside them.
  after: ['smoke'],
  prepare: (context) => testBuild(context),
  async run(context) {
    const { failures, note } = await specMatch(context);
    return { failures, note };
  },
};
