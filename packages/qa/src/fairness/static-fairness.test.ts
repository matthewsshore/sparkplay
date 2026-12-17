import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import { reachOf, staticFairness } from './static-fairness.js';

const games = join(import.meta.dirname, '..', '..', '..', '..', 'games', 'reference');
const load = (game: string) => {
  const manifest = GameManifestSchema.parse(
    JSON.parse(readFileSync(join(games, game, 'src/manifest.json'), 'utf8')),
  );
  const file = join(games, game, 'src/scripts.ts');
  return { manifest, scripts: existsSync(file) ? readFileSync(file, 'utf8') : undefined };
};
const edit = (game: string, change: (m: GameManifest) => void) => {
  const { manifest, scripts } = load(game);
  const m = structuredClone(manifest);
  change(m);
  return staticFairness(GameManifestSchema.parse(m), scripts);
};

describe('staticFairness', () => {
  // Hidden folders are other tests' broken copies, made and removed while this runs.
  const names = readdirSync(games).filter(
    (g) => !g.startsWith('.') && existsSync(join(games, g, 'src/manifest.json')),
  );

  it.each(names)('finds nothing wrong with the reference game %s', (game) => {
    const { manifest, scripts } = load(game);
    expect(staticFairness(manifest, scripts)).toEqual([]);
  });

  const root = join(games, '..', '..');
  const examples = [
    ...readdirSync(join(root, 'docs/agent-manual/examples')).map(
      (f) => `docs/agent-manual/examples/${f}`,
    ),
    ...readdirSync(join(root, 'packages/spec/examples/manifests')).map(
      (f) => `packages/spec/examples/manifests/${f}`,
    ),
  ].filter((f) => f.endsWith('.json'));

  it.each(examples)('finds nothing wrong with the example %s', (file) => {
    const manifest = GameManifestSchema.parse(JSON.parse(readFileSync(join(root, file), 'utf8')));
    expect(staticFairness(manifest)).toEqual([]);
  });

  it('flags a collect win with too few targets and nothing making more', () => {
    const failures = edit('dragon-star-dash', (m) => {
      m.rules.win = { type: 'collect', entity: 'star', count: 999 };
      m.scenes[0]!.spawns = m.scenes[0]!.spawns.filter((s) => s.entity !== 'star-spawner');
    });
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ layer: 'fairness', severity: 'blocker' });
    expect(failures[0]!.message).toMatch(/needs 999 "star" but only \d+ exist/);
  });

  it('flags a platformer goal out of reach', () => {
    const failures = edit('fox-forest', (m) => {
      const flag = m.scenes[0]!.spawns.find((s) => s.entity === 'flag');
      if (flag?.place === 'at') flag.y = 250;
    });
    expect(failures.map((f) => f.message)).toEqual([
      expect.stringMatching(/The "flag" can't be reached/),
    ]);
  });

  it('a script that may spawn the target skips the count check', () => {
    const { manifest } = load('dragon-star-dash');
    const m = structuredClone(manifest);
    m.rules.win = { type: 'collect', entity: 'star', count: 999 };
    m.scenes[0]!.spawns = m.scenes[0]!.spawns.filter((s) => s.entity !== 'star-spawner');
    const valid = GameManifestSchema.parse(m);
    expect(staticFairness(valid, "context.spawn('star', 1, 2)")).toEqual([]);
    expect(staticFairness(valid, 'context.spawn(name, 1, 2)')).toEqual([]);
    expect(staticFairness(valid, "context.spawn('rainbow', 1, 2)")).toHaveLength(1);
  });

  it('catches the Jelly Jump example as it first shipped (platforms above its jump)', () => {
    const root = join(games, '..', '..');
    const m = JSON.parse(
      readFileSync(join(root, 'packages/spec/examples/manifests/jelly-jump.json'), 'utf8'),
    ) as GameManifest;
    const move = m.entities[m.player]!.behaviors.find((b) => b.type === 'platformer')!;
    if (move.type === 'platformer') Object.assign(move, { jumpStrength: 620, gravity: 1400 });
    const failures = staticFairness(GameManifestSchema.parse(m));
    expect(failures[0]?.message).toMatch(/"giant-cupcake" can't be reached/);
  });

  it('flags runner obstacles taller than the jump', () => {
    const failures = edit('robo-rush', (m) => {
      const move = m.entities.robot!.behaviors.find((b) => b.type === 'auto-runner')!;
      if (move.type === 'auto-runner') move.jumpStrength = 150;
    });
    expect(failures.map((f) => f.message)).toEqual([
      expect.stringMatching(
        /can't jump over "cone": it is 50 px tall but the jump only reaches 7 px/,
      ),
    ]);
  });

  it('computes the jump reach from the movement block', () => {
    const { manifest } = load('fox-forest');
    const reach = reachOf(manifest);
    // jumpStrength 760, gravity 1600, double jump: 2 x 760^2 / 3200.
    expect(reach.height).toBeCloseTo(361, 0);
    expect(reach.gravity).toBeCloseTo(1600, 0);
  });
});
