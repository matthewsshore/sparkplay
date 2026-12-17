/** The manual's small example games and the reference games: valid, and winnable with cheats. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadGroundPhysics, loadManifest, World } from '@sparkplay/sdk/headless';
import { winWithCheats } from './cheat-bot.js';

const repo = join(import.meta.dirname, '..', '..', '..', '..');
const examplesDir = join(repo, 'docs', 'agent-manual', 'examples');
const examples = readdirSync(examplesDir).filter((f) => f.endsWith('.json'));

describe('manual example games', () => {
  it('has at least 5', () => {
    expect(examples.length).toBeGreaterThanOrEqual(5);
  });

  it.each(examples)('%s is valid and the cheats-on bot wins it', (file) => {
    const manifest = loadManifest(JSON.parse(readFileSync(join(examplesDir, file), 'utf8')));
    const result = winWithCheats(new World(manifest, { seed: 11 }));
    expect(result.state.status, `${file} after ${result.seconds}s`).toBe('won');
  });
});

describe('reference games (manifests only; scripts are no-ops here)', () => {
  // hill-3d walks on a shaped ground (Rapier).
  beforeAll(async () => {
    await loadGroundPhysics();
  });
  const gamesDir = join(repo, 'games', 'reference');
  const games = readdirSync(gamesDir, { withFileTypes: true })
    // Hidden folders are the mutation tests' broken copies, made while this runs.
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => d.name);
  it.each(games)('%s: the cheats-on bot wins it (or plays on, with no winning)', (game) => {
    const manifest = loadManifest(
      JSON.parse(readFileSync(join(gamesDir, game, 'src', 'manifest.json'), 'utf8')),
    );
    const scripts = Object.fromEntries(manifest.hooks.map((h) => [h.script, () => {}]));
    const justPlay = manifest.rules.win.type === 'just-play';
    const result = winWithCheats(new World(manifest, { seed: 11, scripts }), justPlay ? 30 : 300);
    expect(result.state.status, `${game} after ${result.seconds}s`).toBe(
      justPlay ? 'playing' : 'won',
    );
    if (justPlay) expect(result.state.score, game).toBeGreaterThan(0);
  });
});
