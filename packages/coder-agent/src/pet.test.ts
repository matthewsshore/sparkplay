import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GameManifestSchema,
  PET_NOTE,
  validateGameManifest,
  type GameManifest,
} from '@sparkplay/spec';
import { repoRoot } from './manual.js';
import { petWords, withPet } from './pet.js';

const reference = (game: string): GameManifest =>
  GameManifestSchema.parse(
    JSON.parse(readFileSync(join(repoRoot, 'games/reference', game, 'src/manifest.json'), 'utf8')),
  );
const plan = (pet?: string) => ({
  notes: pet ? [{ value: `${PET_NOTE} ${pet}`, source: 'kid' as const, locked: false }] : [],
});
const followers = (m: GameManifest) =>
  Object.entries(m.entities).filter(([, e]) => e.behaviors.some((b) => b.type === 'follow'));

describe('withPet', () => {
  it('reads what the pet is from its name', () => {
    expect(petWords('a little fox')).toEqual(['fox']);
    expect(petWords('My fluffy baby Dragon!')).toEqual(['dragon']);
    expect(petWords('a')).toEqual([]);
  });

  it('leaves a game alone when the plan has no pet', () => {
    const game = reference('cat-vs-broccoli');
    expect(withPet(game, plan())).toBe(game);
  });

  it('adds the pet beside the hero in every scene when the coder left it out', () => {
    const game = reference('cat-vs-broccoli');
    const out = withPet(game, plan('a little fox'));
    expect(followers(out).map(([id]) => id)).toEqual(['fox']);
    expect(out.assets.fox).toMatchObject({ kind: 'hero' });
    for (const scene of out.scenes) {
      const hero = scene.spawns.find((s) => s.entity === game.player);
      const fox = scene.spawns.find((s) => s.entity === 'fox');
      if (hero?.place !== 'at') continue;
      expect(fox).toMatchObject({ place: 'at', x: hero.x });
    }
    expect(validateGameManifest(out).ok).toBe(true);
  });

  it('makes a standing pet the coder drew follow the hero', () => {
    const game = reference('cat-vs-broccoli');
    const drawn: GameManifest = {
      ...game,
      assets: { ...game.assets, puppy: { kind: 'hero' } },
      entities: { ...game.entities, puppy: { asset: 'puppy', behaviors: [] } },
    };
    const out = withPet(drawn, plan('a puppy'));
    expect(followers(out).map(([id]) => id)).toEqual(['puppy']);
    expect(Object.keys(out.entities).length).toBe(Object.keys(drawn.entities).length);
  });

  it("keeps a follower named for the pet, and dresses a reference game's pup as the kid's pet", () => {
    const hill = reference('hill-3d');
    expect(withPet(hill, plan('a pup'))).toBe(hill);
    const out = withPet(hill, plan('a unicorn'));
    expect(followers(out)).toEqual([['pup', expect.objectContaining({ asset: 'unicorn' })]]);
    expect(out.assets.unicorn).toMatchObject({ kind: 'hero' });
    expect(validateGameManifest(out).ok).toBe(true);
  });

  it("doesn't take a name that's already used", () => {
    const game = reference('fox-forest');
    const out = withPet(game, plan('fox'));
    const ids = followers(out).map(([id]) => id);
    expect(ids).toHaveLength(1);
    expect(ids[0]).toMatch(/fox/);
    expect(validateGameManifest(out).ok).toBe(true);
  });
});
