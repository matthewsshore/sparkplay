/** Robo Rush, played headless: a jumping bot reaches the charger without cheats. */
import { describe, expect, it } from 'vitest';
import { jumpProfile, loadManifest, World } from '@sparkplay/sdk/headless';
import manifestJson from './manifest.json';

const manifest = loadManifest(manifestJson);

/** Jumps when the next cone is about half a jump ahead. */
function play(seed: number): World {
  const w = new World(manifest, { seed });
  const jump = jumpProfile(manifest);
  const distance = jump.speed * jump.airtime;
  for (let i = 0; i < 60 * 60 && w.status === 'playing'; i++) {
    const robot = w.player!;
    const next = w
      .getState()
      .entities.filter((e) => e.entity === 'cone' && e.x > robot.x)
      .sort((a, b) => a.x - b.x)[0];
    const ahead = next ? next.x - robot.x : Infinity;
    w.setInput(ahead < distance * 0.5 + 30 && w.getState().grounded ? ['up'] : []);
    w.step();
  }
  return w;
}

describe('Robo Rush', () => {
  it('generates a course of cones, bolts and the charger', () => {
    const entities = new World(manifest, { seed: 1 }).getState().entities;
    expect(entities.filter((e) => e.entity === 'cone').length).toBeGreaterThan(8);
    expect(entities.filter((e) => e.entity === 'charger')).toHaveLength(1);
  });

  it.each([1, 2, 3])('a jumping bot reaches the charger without losing (seed %i)', (seed) => {
    const state = play(seed).getState();
    expect(state).toMatchObject({ status: 'won', lives: 3 });
  });

  it('is lost by never jumping', () => {
    const w = new World(manifest, { seed: 1 });
    for (let i = 0; i < 60 * 60 && w.status === 'playing'; i++) w.step();
    expect(w.getState()).toMatchObject({ status: 'lost', loseReason: 'out-of-lives' });
  });
});
