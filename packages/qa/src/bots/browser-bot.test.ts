/** The runner bot, played without a browser: `runBot` only needs `window.__spark`. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jumpProfile, loadManifest, World } from '@sparkplay/sdk/headless';
import type { GameManifest } from '@sparkplay/spec';
import { gameRoles } from '../game-roles.js';
import { OVER_IN_SECONDS } from '../layers/fairness.js';
import { runBot } from './browser-bot.js';

const repo = join(import.meta.dirname, '..', '..', '..', '..');
const LOG = { width: 56, height: 48 };

/**
 * Robo Rush as a dino run: logs in a row, `gap` jumps apart, with an egg over the middle of each
 * gap, on ground made of solid tiles (or on the scene's own floor).
 */
function dinoRun(options: { gap: number; tiles: boolean; speed: number; jumpStrength: number }) {
  const m = JSON.parse(
    readFileSync(join(repo, 'games/reference/robo-rush/src/manifest.json'), 'utf8'),
  ) as GameManifest;
  const { speed, jumpStrength } = options;
  Object.assign(m.entities.robot!.behaviors[0]!, { speed, jumpStrength });
  m.entities.cone!.size = LOG;
  m.assets.dirt = { kind: 'terrain' };
  m.entities.dirt = {
    asset: 'dirt',
    size: { width: 64, height: 64 },
    behaviors: [{ type: 'solid' }],
  };
  const top = options.tiles ? 1152 : 1280;
  const width = 8000;
  const scene = m.scenes[0]!;
  scene.size = { width, height: 1280 };
  delete scene.generate;
  scene.spawns = [
    { place: 'at', entity: 'robot', x: 120, y: top - 36 },
    { place: 'at', entity: 'charger', x: width - 150, y: top - 60 },
  ];
  if (options.tiles)
    scene.tiles = {
      size: 64,
      legend: { '#': 'dirt' },
      rows: Array.from({ length: 20 }, (_, row) => (row >= 18 ? '#' : '.').repeat(125)),
    };
  const jump = jumpProfile(m);
  const step = options.gap * jump.speed * jump.airtime + LOG.width;
  for (let x = 900; x < width - 400; x += step) {
    scene.spawns.push({ place: 'at', entity: 'cone', x, y: top - LOG.height / 2 });
    if (x + step < width - 400)
      scene.spawns.push({ place: 'at', entity: 'bolt', x: x + step / 2, y: top - 150 });
  }
  return loadManifest(m);
}

async function play(manifest: GameManifest) {
  let world = new World(manifest, { seed: 1 });
  let input: { actions?: string[]; pointer?: { x: number; y: number } | null } = {};
  const getState = () => ({ ...world.getState(), player: world.player ?? null });
  vi.stubGlobal('window', {
    __spark: {
      getState,
      setTimeScale: () => {},
      restart: (seed: number) => {
        world = new World(manifest, { seed });
      },
      sendInput: (next: typeof input) => (input = next),
      step: (count: number) => {
        for (let i = 0; i < count; i++) {
          world.setInput(input.actions ?? [], input.pointer ?? null);
          world.step();
        }
        return getState();
      },
      getInputLog: () => [],
    },
  });
  return runBot({
    style: 'auto-runner',
    seed: 1,
    seconds: 60,
    invincible: false,
    roles: gameRoles(manifest),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('the runner bot', () => {
  it.each([
    { tiles: true, speed: 300, jumpStrength: 700 },
    { tiles: true, speed: 380, jumpStrength: 600 },
    { tiles: true, speed: 480, jumpStrength: 850 },
    { tiles: false, speed: 300, jumpStrength: 700 },
  ])('wins a fair run: logs well over a jump apart ($speed px/s, tiles: $tiles)', async (o) => {
    for (const gap of [1.3, 1.8, 2.5])
      expect(await play(dinoRun({ ...o, gap })), `gap ${gap}`).toMatchObject({ status: 'won' });
  });

  it('still loses in seconds when every jump lands on the next log', async () => {
    const run = await play(dinoRun({ gap: 0.3, tiles: true, speed: 300, jumpStrength: 700 }));
    expect(run.status).toBe('lost');
    expect(run.seconds).toBeLessThan(OVER_IN_SECONDS);
  });
});
