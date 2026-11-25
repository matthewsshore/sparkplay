/**
 * A short clip of a game being played, for the journey's galleries ("What kind of game?", "How do
 * you win?"): the generic bot plays the game's test build (invincible) and a picture is kept
 * every few steps. `pnpm clips` turns them into looping animated pictures.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runBot, type BotOptions } from './bots/browser-bot.js';
import { openGame } from './browser-session.js';
import { gameRoles } from './game-roles.js';
import { checkManifest } from './manifest-check.js';

export interface ClipOptions {
  /** Game seconds to play before the clip starts (past the first moments). */
  skip?: number;
  /** Seconds the clip lasts (game time). */
  seconds?: number;
  /** Pictures a second. */
  fps?: number;
  /** Width of each picture, in pixels. */
  width?: number;
  seed?: number;
}

/** Plays a game and returns its clip's pictures (JPEG files), in order. */
export async function recordClip(gameDir: string, options: ClipOptions = {}): Promise<Buffer[]> {
  const { manifest } = checkManifest(gameDir);
  if (!manifest) throw new Error(`${gameDir} has no valid manifest.`);
  const fps = options.fps ?? 10;
  const seconds = options.seconds ?? 3;
  const skip = options.skip ?? 1;
  const every = Math.max(2, Math.round(60 / fps / 2) * 2);
  const session = await openGame({
    gameDir,
    gameId: 'clip',
    workDir: mkdtempSync(join(tmpdir(), 'clip-')),
    manifest,
    metrics: { fps: 0, bundleKb: 0 },
    budgetSeconds: seconds + skip,
  });
  try {
    if (!session.started) throw new Error(`${gameDir} didn't start.`);
    const roles = gameRoles(manifest);
    const bot: BotOptions = {
      style: roles.movement ?? 'idle',
      seed: options.seed ?? 1,
      seconds: skip + seconds,
      invincible: true,
      roles,
      capture: { every, max: Math.round((skip + seconds) * fps), width: options.width ?? 360 },
    };
    const run = await session.page.evaluate(runBot, bot);
    const frames = (run.frames ?? []).slice(Math.round(skip * fps));
    return frames.map((f) => Buffer.from(f.replace(/^data:image\/jpeg;base64,/, ''), 'base64'));
  } finally {
    await session.close();
  }
}
