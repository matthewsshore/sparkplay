/** Fox Forest, played headless: a run-and-jump bot reaches the flag; slimes can be stomped. */
import { describe, expect, it } from 'vitest';
import { loadManifest, World } from '@sparkplay/sdk/headless';
import manifestJson from './manifest.json';
import { scripts } from './scripts';

const manifest = loadManifest(manifestJson);
const newGame = () => new World(manifest, { seed: 1, scripts });

describe('Fox Forest', () => {
  it('builds the level from its tile map', () => {
    const entities = newGame().getState().entities;
    expect(entities.filter((e) => e.entity === 'dirt')).toHaveLength(45);
    expect(entities.filter((e) => e.entity === 'branch').length).toBeGreaterThan(20);
    expect(entities.filter((e) => e.entity === 'coin').length).toBeGreaterThan(10);
  });

  it('a bot that runs right and jumps over slimes reaches the flag', () => {
    const w = newGame();
    for (let i = 0; i < 60 * 90 && w.status === 'playing'; i++) {
      const fox = w.player!;
      const slime = w
        .getState()
        .entities.filter((e) => e.entity === 'slime' && e.x > fox.x)
        .sort((a, b) => a.x - b.x)[0];
      const near = slime !== undefined && slime.x - fox.x < 170;
      w.setInput(near && w.getState().grounded ? ['right', 'up'] : ['right']);
      w.step();
    }
    expect(w.getState().status).toBe('won');
    expect(w.getState().lives).toBeGreaterThan(0);
  });

  it('stomping a slime defeats it, scores 5 and says "Boing!"', () => {
    const w = newGame();
    const slime = w.getState().entities.find((e) => e.entity === 'slime')!;
    w.teleportPlayer(slime.x, slime.y - 120);
    for (let i = 0; i < 40 && Object.keys(w.getState().defeated).length === 0; i++) w.step();
    expect(w.getState()).toMatchObject({ defeated: { slime: 1 }, message: 'Boing!', lives: 3 });
  });
});
