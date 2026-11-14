import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameManifestSchema, type GameManifest } from '@sparkplay/spec';
import type { Scenario } from './schema.js';
import { spawnFacts, spawnGaps, withSpawnWaits } from './spawn-waits.js';
import { gameFacts } from './writer.js';

const repo = join(import.meta.dirname, '..', '..', '..', '..');
const reference = (game: string): GameManifest =>
  GameManifestSchema.parse(
    JSON.parse(readFileSync(join(repo, 'games/reference', game, 'src/manifest.json'), 'utf8')),
  );

/** A game whose stars come from a spawner every 3 s (like Matt's "Little Star, Big Star"). */
function starGame(): GameManifest {
  const m = reference('dragon-star-dash');
  m.entities['star-maker'] = {
    behaviors: [{ type: 'spawner', entity: Object.keys(m.entities)[0]!, every: 3, max: 6 }],
  };
  return m;
}

describe('waiting for spawned things', () => {
  it('knows how often each spawned thing arrives', () => {
    const m = starGame();
    const made = Object.keys(m.entities)[0]!;
    expect(spawnGaps(m).get(made)).toBe(3);
    expect(spawnFacts(m).join('\n')).toContain(
      `star-maker makes a new ${made} every 3 s (at most 6 at once)`,
    );
    expect(gameFacts(m)).toContain('wait at least this long');
  });

  it('stretches a too-short wait for a spawned copy to the spawn time plus a second', () => {
    const m = starGame();
    const made = Object.keys(m.entities)[0]!;
    const scenario: Scenario = {
      name: 'collect them all',
      steps: [
        { do: 'waitUntil', expect: `count.${made}`, op: '>=', value: 1, seconds: 2.4 },
        { do: 'waitUntil', expect: `count.${made}`, op: '>=', value: 1, seconds: 10 },
        { do: 'waitUntil', expect: 'score', op: '>=', value: 1, seconds: 1 },
      ],
    };
    const stretched = withSpawnWaits(scenario, m).steps as { seconds?: number }[];
    expect(stretched.map((s) => s.seconds)).toEqual([4, 10, 1]);
  });

  it('leaves games without spawners alone', () => {
    const m = reference('fox-forest');
    const scenario = {
      name: 'x',
      steps: [{ do: 'waitUntil', expect: 'count.coin', op: '>=', value: 1, seconds: 1 }],
    } as Scenario;
    expect(withSpawnWaits(scenario, m)).toBe(scenario);
    expect(withSpawnWaits(scenario, undefined)).toBe(scenario);
  });
});
